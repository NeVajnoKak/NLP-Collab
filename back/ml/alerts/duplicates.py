"""Build a sparse index of similar (not identical) descriptions per snapshot."""
import hashlib
import json
import os
from pathlib import Path

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

THRESHOLD = 0.90


def matches(rows):
    texts = sorted({r["description"].strip() for r in rows
                    if len(r["description"].split()) >= 10})
    if len(texts) < 2:
        return []
    keys = [hashlib.sha256(t.encode()).hexdigest() for t in texts]
    vectors = TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True,
                              token_pattern=r"(?u)\b\w+\b").fit_transform(texts)
    pairs = []
    for start in range(0, len(texts), 128):
        block = cosine_similarity(vectors[start:start + 128], vectors, dense_output=False)
        block.data[block.data < THRESHOLD] = 0
        block.eliminate_zeros()
        for i, j, score in zip(*sparse_entries(block)):
            if start + i < j:
                pairs.append({"a": keys[start+i], "b": keys[j], "score": round(float(score), 6)})
    return pairs


def sparse_entries(block):
    coo = block.tocoo()
    return coo.row, coo.col, coo.data


if __name__ == "__main__":
    data = Path(os.getenv("CTI_DATA_DIR", "data"))
    for source in ("cedb", "eurepoc"):
        path = data / (source + ".json")
        if not path.exists():
            continue
        raw = path.read_bytes()
        pairs = matches(json.loads(raw))
        result = {"snapshot": hashlib.sha256(raw).hexdigest(),
                  "threshold": THRESHOLD, "pairs": pairs}
        target = data / (source + "_similarity.json")
        tmp = target.with_suffix(".tmp")
        tmp.write_text(json.dumps(result), encoding="utf-8")
        tmp.replace(target)
        print(source, len(pairs), "similar description pairs")
