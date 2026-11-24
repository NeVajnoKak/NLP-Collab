"""Local inference for user-provided permitted text. Results are candidates, never confirmed incidents."""
import json, os, sys, re
from pathlib import Path
from joblib import load
from ner import features,spans
D=Path(os.getenv('CTI_DATA_DIR','data'))
def main():
    text=json.load(sys.stdin)['text']; out={'relevance':None,'entities':[],'techniques':[],'notes':[]}
    if (D/'relevance.joblib').exists():
        model=load(D/'relevance.joblib'); sentences=[s.strip() for s in re.split(r'(?<=[.!?])\s+|\n+',text) if s.strip()]; out['relevance']=[{'text':s,'relevant':bool(p)} for s,p in zip(sentences,model.predict(sentences))]
    else: out['notes'].append('Relevance model not trained: python ml/train.py')
    if (D/'ner.joblib').exists():
        model=load(D/'ner.joblib'); matches=list(re.finditer(r'\w+(?:[.\-]\w+)*|[^\w\s]',text)); tokens=[m.group() for m in matches]
        if tokens:
            tags=model.predict(list(features(tokens))).tolist()
            for a,b,k in sorted(spans(tags)):
                start,end=matches[a].start(),matches[b-1].end(); out['entities'].append({'text':text[start:end],'label':k,'start':start,'end':end})
        out['notes'].append('NER uses a simple inference tokenizer; verify candidates manually.')
    else: out['notes'].append('NER model not trained: python ml/ner.py')
    if (D/'attack.json').exists():
        for t in json.loads((D/'attack.json').read_text()):
            if t['id'] and re.search(r'(?<![\w.])'+re.escape(t['id'])+r'(?![\w.])',text,re.I):out['techniques'].append({'id':t['id'],'name':t['name'],'method':'Explicit ATT&CK ID mention; not inferred behavior'})
    else: out['notes'].append('Import MITRE reference to resolve explicit ATT&CK IDs.')
    print(json.dumps(out,ensure_ascii=False))
if __name__=='__main__':main()
