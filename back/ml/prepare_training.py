"""Fetch only the published files required for the two baseline trainers."""
import hashlib
import os
import subprocess
import sys
from pathlib import Path
from urllib.request import Request, urlopen
import time

ROOT = Path(__file__).resolve().parent.parent
D = Path(os.environ.get('CTI_DATA_DIR', str(ROOT / 'data'))).resolve()
ANNO = 'https://raw.githubusercontent.com/boschresearch/anno-ctr-lrec-coling-2024/d510b6949e1938d47c93a43eedd562dc538439dc/AnnoCTR/ner_json/'
SMAH = 'https://raw.githubusercontent.com/davidmohaisen/SMAH-CTI/main/'
SHA = 'c32bd166e893683800121ae9e13197770a345987912dc9dc31f0be19d9693b5a'

def fetch(url, path, sha=None):
    path.parent.mkdir(parents=True, exist_ok=True)
    part = path.with_suffix(path.suffix + '.part')
    for attempt in range(3):
        try:
            print('Downloading', url, flush=True)
            with urlopen(Request(url, headers={'User-Agent': 'ThreatBrief academic research'}), timeout=120) as src, part.open('wb') as dst:
                while chunk := src.read(1024 * 1024):
                    dst.write(chunk)
            if sha and hashlib.sha256(part.read_bytes()).hexdigest() != sha:
                raise ValueError('Published SMAH checksum mismatch; verify the dataset release before training')
            part.replace(path)
            return
        except Exception:
            part.unlink(missing_ok=True)
            if attempt == 2:
                raise
            time.sleep(2 ** (attempt + 1))

def main():
    for name, url in [('data/SMAH-CTI.json', SMAH + 'data/SMAH-CTI.json'), *[(f'splits/{s}_report_ids.json', SMAH + f'splits/{s}_report_ids.json') for s in ('train','dev','test')]]:
        fetch(url, D / 'raw/smah' / name, SHA if name.startswith('data/') else None)
    for split in ('train','dev','test'):
        fetch(ANNO + split + '.json', D / 'raw/annoctr/AnnoCTR/ner_json' / (split + '.json'))
    env = dict(os.environ, CTI_DATA_DIR=str(D))
    for script in ('train.py','ner.py'):
        print('Training', script, flush=True)
        subprocess.run([sys.executable, str(ROOT / 'ml' / script)], cwd=ROOT, env=env, check=True)
    for name in ('relevance.joblib','ner.joblib','metrics.json','ner_metrics.json'):
        if not (D / name).is_file() or not (D / name).stat().st_size:
            raise RuntimeError('Missing output: ' + name)
    print('ML artifacts ready:', D, flush=True)

if __name__ == '__main__':
    main()
