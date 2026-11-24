"""Reproducible relevance baseline on frozen SMAH report splits. No fabricated metrics."""
import json, os, sys, re
from pathlib import Path
from sklearn.pipeline import make_pipeline
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.svm import LinearSVC
from sklearn.metrics import accuracy_score, precision_recall_fscore_support, confusion_matrix
from joblib import dump
D=Path(os.getenv('CTI_DATA_DIR','data')); root=D/'raw/smah'
sys.path.insert(0,str(Path(__file__).resolve().parent.parent)); from sync import write

def walk(x):
    if isinstance(x,dict):
        if 'sentence_text' in x: yield x
        else:
            for v in x.values(): yield from walk(v)
    elif isinstance(x,list):
        for v in x: yield from walk(v)
def ids(x):
    if isinstance(x,list): return {str(i) if not isinstance(i,dict) else str(i.get('report_id',i.get('id',''))) for i in x}
    if isinstance(x,dict):
        for v in x.values():
            if isinstance(v,list): return ids(v)
    raise ValueError('Cannot read frozen report IDs')
def label(r):
    v=next((r[k] for k in ('relevance','relevant','is_relevant','relevance_label','label') if k in r),None)
    if isinstance(v,bool): return int(v)
    if isinstance(v,int) and v in (0,1): return v
    if isinstance(v,str):
        s=v.lower().strip().replace('-','_').replace(' ','_');
        if s in ('relevant','true','1','yes'): return 1
        if s in ('non_relevant','irrelevant','not_relevant','false','0','no'): return 0
    raise ValueError(f'Unrecognized relevance field: {v!r}; inspect source schema')
rows=list(walk(json.loads((root/'data/SMAH-CTI.json').read_text())))
sets={k:ids(json.loads((root/f'splits/{k}_report_ids.json').read_text())) for k in ('train','dev','test')}
assert not (sets['train']&sets['test'] or sets['train']&sets['dev'] or sets['dev']&sets['test'])
parts={k:[] for k in sets}
for r in rows:
    rid=str(r.get('doc_id',r.get('report_id',r.get('document_id',''))))
    for k,s in sets.items():
        if rid in s: parts[k].append((r['sentence_text'],label(r))); break
if any(not p for p in parts.values()): raise ValueError('Missing split rows; check report_id and schema')
results=[]; models={}
for name,clf in [('TF-IDF + Logistic Regression',LogisticRegression(max_iter=1000,class_weight='balanced',random_state=42)),('TF-IDF + Linear SVM',LinearSVC(class_weight='balanced',random_state=42))]:
    model=make_pipeline(TfidfVectorizer(ngram_range=(1,2),min_df=2,max_features=60000,sublinear_tf=True),clf); x,y=zip(*parts['train']); model.fit(x,y); models[name]=model
    for split in ('dev','test'):
        xx,yy=zip(*parts[split]); pred=model.predict(xx); p,r,f,_=precision_recall_fscore_support(yy,pred,average='macro',zero_division=0); results.append({'model':name,'split':split,'accuracy':accuracy_score(yy,pred),'precision':p,'recall':r,'f1':f,'confusion':confusion_matrix(yy,pred,labels=[0,1]).tolist(),'samples':len(yy)})
best=max((x for x in results if x['split']=='dev'),key=lambda x:x['f1'])['model']; dump(models[best],D/'relevance.joblib'); write('metrics.json',{'status':'evaluated','task':'SMAH sentence relevance; macro averages; report-level frozen split','sizes':{k:len(v) for k,v in parts.items()},'selectedModel':best,'results':results}); print(json.dumps(results,indent=2))
