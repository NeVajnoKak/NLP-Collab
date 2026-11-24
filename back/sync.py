"""Download published datasets, normalize incidents, preserve research corpora and provenance."""
import os, sys, json, re, subprocess, urllib.request, urllib.parse, hashlib, tempfile
from pathlib import Path
from datetime import datetime, timezone
import pandas as pd
import pycountry
D=Path(os.getenv('CTI_DATA_DIR','data')); D.mkdir(parents=True,exist_ok=True)
RAW=D/'raw'; RAW.mkdir(exist_ok=True)
CEDB='https://gotech.umd.edu/sites/default/files/2026-11/Cyber%20Events%20Database%20-%202014-October2026.xlsx'
EU='https://zenodo.org/records/14965395/files/eurepoc_global_dataset_1_3.csv?download=1'
MITRE='https://raw.githubusercontent.com/mitre-attack/attack-stix-data/master/enterprise-attack/enterprise-attack.json'
REPOS={'annoctr':'https://github.com/boschresearch/anno-ctr-lrec-coling-2024.git','smah':'https://github.com/davidmohaisen/SMAH-CTI.git','ctinexus':'https://github.com/peng-gao-lab/CTINexus.git','cyberner':'https://github.com/ChammakhYasir/CyberNER.git'}
ALL=['cedb','eurepoc',*REPOS,'mitre','gdelt']
def write(name,obj):
    f=D/name
    with tempfile.NamedTemporaryFile('w',dir=D,delete=False,encoding='utf-8') as t:
        json.dump(obj,t,ensure_ascii=False,allow_nan=False); p=t.name
    os.replace(p,f)
def download(url,p):
    p=Path(p); tmp=p.with_suffix(p.suffix+'.part')
    try:
        with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'University CTI research/1.0'}),timeout=90) as r, tmp.open('wb') as f:
            while chunk:=r.read(1024*1024): f.write(chunk)
        os.replace(tmp,p)
    finally:
        tmp.unlink(missing_ok=True)
    return p
def clean(x):
    if x is None or pd.isna(x): return ''
    s=str(x).strip(); return '' if s.lower() in {'nan','none','null','unknown','undetermined','not available','n/a','na','-'} else s

def key(x): return re.sub(r'[^a-z0-9]+','_',str(x).lower()).strip('_')
def get(row,*keys):
    return next((clean(row.get(k)) for k in keys if clean(row.get(k))), '')
def date(s):
    if not s: return ''
    try:
        if re.match(r'^\d{4}-\d{2}-\d{2}',s): return datetime.fromisoformat(s[:10]).date().isoformat()
        d=pd.to_datetime(s,dayfirst=True,errors='coerce'); return '' if pd.isna(d) else d.date().isoformat()
    except Exception: return ''
COUNTRY_ALIASES={'russia':'RUS','united states of america':'USA','united states':'USA','uk':'GBR','south korea':'KOR','north korea':'PRK','iran':'IRN','syria':'SYR','taiwan':'TWN','czech republic':'CZE','vietnam':'VNM','kosovo':'XKX','palestine':'PSE','ivory coast':'CIV','venezuela':'VEN','moldova':'MDA','bolivia':'BOL','tanzania':'TZA','democratic republic of the congo':'COD'}
def countries(s):
    out=[]
    for item in re.split(r'[;|]',s):
        item=item.strip(); c=COUNTRY_ALIASES.get(item.lower())
        if not c:
            try: c=pycountry.countries.lookup(item).alpha_3
            except LookupError: continue
        if c not in out: out.append(c)
    return out

def load_table(p):
    if p.suffix.lower()=='.xlsx':
        book=pd.ExcelFile(p); frames=[pd.read_excel(book,sheet_name=s,dtype=str) for s in book.sheet_names]; return max(frames,key=lambda f:len(f))
    return pd.read_csv(p,dtype=str,sep=None,engine='python',encoding='utf-8-sig')
def normalize(p,source):
    df=load_table(p); df.columns=[key(c) for c in df.columns]; cols=set(df.columns)
    if source=='cedb' and not ({'event_date','description'}<=cols and ({'country','country_iso3','target_country'}&cols)): raise ValueError(f'Unrecognized CEDB schema: {list(df.columns)}')
    if source=='eurepoc' and not ({'incident_id','start_date'}<=cols and ({'receiver_country','receiver_country_alpha_3_code'}&cols)): raise ValueError(f'Unrecognized EuRepoC schema: {list(df.columns)}')
    result={}
    for r in df.to_dict('records'):
        if source=='cedb':
            desc=get(r,'description','event_description'); org=get(r,'organization','target_organization'); cat=get(r,'event_type','event_effect','effect','event_category','type','event_type_name'); ident=get(r,'slug','id','event_id'); dt=date(get(r,'event_date')); cc=countries(get(r,'country_iso3')) or countries(get(r,'country','target_country')); actor=get(r,'actor'); industry=get(r,'industry','industry_name','industry_code'); title=get(r,'title','event_title') or (org+' — '+cat if org and cat else org or desc[:120]); url=get(r,'source_url')
        else:
            desc=get(r,'description','incident_description'); org=get(r,'receiver_name'); cat=get(r,'incident_type','operation_type'); ident=get(r,'incident_id'); dt=date(get(r,'start_date')); cc=countries(get(r,'receiver_country_alpha_3_code')) or countries(get(r,'receiver_country')); actor=get(r,'initiator_name'); industry=get(r,'receiver_category','receiver_subcategory'); title=get(r,'name','incident_name','title') or desc[:120]; url=get(r,'source_url','source_urls','article_url')
        if not title and not desc: continue
        ident=ident or hashlib.sha256((dt+'|'+desc+'|'+org).encode()).hexdigest()[:24]
        if ident in result:
            result[ident]['countries']=sorted(set(result[ident]['countries']+cc)); continue
        url=next((u.strip() for u in re.split(r'[;|]',url) if u.strip().startswith(('https://','http://'))),'')
        result[ident]={'id':ident,'source':source,'date':dt,'title':title or 'Untitled incident','description':desc,'countries':cc,'actor':actor,'organization':org,'industry':industry,'category':cat,'url':url}
    rows=list(result.values()); mapped=sum(bool(x['countries']) for x in rows)
    if not rows or not mapped: raise ValueError('No usable mapped incidents; check source columns and country values')
    write(source+'.json',rows); return len(rows),f'{mapped} geographically coded; {len(df)-len(rows)} duplicate/empty rows skipped. File: {p.name}'
def sync(id,local=None):
    if id in ('cedb','eurepoc'):
        p=Path(local) if local else download(CEDB if id=='cedb' else EU,RAW/(id+('.xlsx' if id=='cedb' else '.csv'))); return normalize(p,id)
    if id in REPOS:
        p=RAW/id
        if not p.exists(): subprocess.run(['git','clone','--depth','1',REPOS[id],str(p)],check=True,timeout=180)
        else: subprocess.run(['git','-C',str(p),'pull','--ff-only'],check=True,timeout=180)
        rev=subprocess.check_output(['git','-C',str(p),'rev-parse','HEAD'],text=True).strip(); files=[f for f in p.rglob('*') if f.is_file() and '.git' not in f.parts and f.suffix.lower() in {'.json','.jsonl','.conll','.txt','.tsv','.csv','.ann','.parquet'}]; return len(files),f'{len(files)} corpus/support files (not incident counts); commit {rev[:12]}. Research corpus; check upstream license.'
    if id=='mitre':
        p=download(MITRE,RAW/'enterprise-attack.json'); obj=json.loads(p.read_text()); out=[]
        for x in obj['objects']:
            if x.get('type')!='attack-pattern' or x.get('revoked') or x.get('x_mitre_deprecated'): continue
            refs=[r for r in x.get('external_references',[]) if r.get('source_name')=='mitre-attack']; ref=refs[0] if refs else {}; out.append({'id':ref.get('external_id',''),'name':x['name'],'description':x.get('description',''),'tactics':[k['phase_name'] for k in x.get('kill_chain_phases',[]) if k.get('kill_chain_name')=='mitre-attack'],'url':ref.get('url','')})
        if not out: raise ValueError('Empty MITRE bundle')
        write('attack.json',out); return len(out),'Active Enterprise techniques/sub-techniques; original STIX bundle retained.'
    if id=='gdelt':
        q=urllib.parse.urlencode({'query':'(cyberattack OR ransomware OR "data breach")','mode':'artlist','format':'json','maxrecords':150,'timespan':'7d','sort':'datedesc'}); p=download('https://api.gdeltproject.org/api/v2/doc/doc?'+q,RAW/'gdelt.json'); obj=json.loads(p.read_text()); articles=obj.get('articles');
        if not isinstance(articles,list): raise ValueError('GDELT response missing articles')
        out={}
        for x in articles:
            u=x.get('url',''); d=x.get('seendate','');
            if not u.startswith(('http://','https://')): continue
            out[u]={'title':x.get('title',''),'url':u,'date':d,'publisherCountry':x.get('sourcecountry',''),'domain':x.get('domain','')}
        write('news.json',list(out.values())); return len(out),'Article candidates; publisher country is not victim location.'
    raise ValueError('Unknown source')
def main():
    arg=sys.argv[1] if len(sys.argv)>1 else 'all'; ids=ALL if arg=='all' else [arg]; status=json.loads((D/'sources.json').read_text()) if (D/'sources.json').exists() else {}; failed=False
    for id in ids:
        try:
            n,detail=sync(id,sys.argv[2] if len(sys.argv)>2 else None); status[id]={'status':'Imported','count':n,'detail':detail,'updated':datetime.now(timezone.utc).isoformat()}; print(id,n,detail,flush=True)
        except Exception as e:
            failed=True; old=status.get(id,{}); status[id]={'status':'Error (cached data retained)' if old.get('count') else 'Error','count':old.get('count',0),'detail':str(e),'updated':datetime.now(timezone.utc).isoformat()}; print(id,e,file=sys.stderr,flush=True)
        write('sources.json',status)
    sys.exit(int(failed))
if __name__=='__main__': main()
