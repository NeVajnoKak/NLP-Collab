"""AnnoCTR token-level baseline, using upstream frozen split and exact-span metrics."""
import json, os, sys, re
from pathlib import Path
from sklearn.feature_extraction import DictVectorizer
from sklearn.linear_model import SGDClassifier
from sklearn.pipeline import make_pipeline
from joblib import dump
D=Path(os.getenv('CTI_DATA_DIR','data')); root=D/'raw/annoctr/AnnoCTR/ner_json'

def features(tokens):
    for i,t in enumerate(tokens):
        f={'word':t.lower(),'prefix':t[:3].lower(),'suffix':t[-3:].lower(),'upper':t.isupper(),'title':t.istitle(),'digits':any(c.isdigit() for c in t),'shape':re.sub(r'[A-Z]+','A',re.sub(r'[a-z]+','a',re.sub(r'\d+','0',t)))}
        for delta in (-2,-1,1,2):
            j=i+delta; f[f'context{delta}']=tokens[j].lower() if 0<=j<len(tokens) else '<boundary>'
        yield f

def spans(tags):
    out=set(); start=None; kind=None
    for i,t in enumerate([*tags,'O']):
        prefix,_,k=str(t).partition('-'); active=prefix in ('B','I') and bool(k)
        if start is not None and (not active or prefix=='B' or k!=kind): out.add((start,i,kind)); start=None
        if active and start is None: start=i; kind=k
    return out

def load(split):
    p=root/(split+'.json'); s=p.read_text(encoding='utf-8');
    try: rows=json.loads(s); rows=rows if isinstance(rows,list) else [rows]
    except json.JSONDecodeError: rows=[json.loads(l) for l in s.splitlines() if l.strip()]
    out=[]
    for r in rows:
        ts=r['tokens']; labels=r['all_tags']; assert len(ts)==len(labels)
        if ts: out.append((ts,labels))
    if not out: raise ValueError('Empty AnnoCTR split '+split)
    return out

def main():
    sys.path.insert(0,str(Path(__file__).resolve().parent.parent)); from sync import write
    parts={k:load(k) for k in ('train','dev','test')}; train=parts['train']; X=[f for ts,_ in train for f in features(ts)]; y=[t for _,labels in train for t in labels]
    model=make_pipeline(DictVectorizer(),SGDClassifier(loss='log_loss',class_weight='balanced',max_iter=15,tol=1e-3,random_state=42)); model.fit(X,y); del X,y
    results=[]
    for split in ('dev','test'):
        tp=fp=fn=correct=total=0; per={}
        for ts,labels in parts[split]:
            pred=model.predict(list(features(ts))).tolist(); a,b=spans(labels),spans(pred); tp+=len(a&b); fp+=len(b-a); fn+=len(a-b); correct+=sum(x==y for x,y in zip(labels,pred)); total+=len(labels)
            for kind in {t[2] for t in a|b}:
                v=per.setdefault(kind,[0,0,0]); v[0]+=sum(t[2]==kind for t in a&b); v[1]+=sum(t[2]==kind for t in b-a); v[2]+=sum(t[2]==kind for t in a-b)
        p=tp/max(1,tp+fp); r=tp/max(1,tp+fn); f=2*p*r/max(1e-12,p+r); by=[]
        for kind,(t,x,z) in sorted(per.items()):
            pp=t/max(1,t+x); rr=t/max(1,t+z); by.append({'label':kind,'precision':pp,'recall':rr,'f1':2*pp*rr/max(1e-12,pp+rr),'support':t+z})
        results.append({'model':'AnnoCTR · SGD token classifier','split':split,'accuracy':correct/max(1,total),'precision':p,'recall':r,'f1':f,'confusion':[],'samples':len(parts[split]),'task':'Exact-span micro P/R/F1; token accuracy','perLabel':by})
    dump(model,D/'ner.joblib'); write('ner_metrics.json',{'status':'evaluated','task':'AnnoCTR NER; exact-span micro averages','results':results}); print(json.dumps(results,indent=2))
if __name__=='__main__': main()
