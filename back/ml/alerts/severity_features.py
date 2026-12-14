"""Shared training features and grouped splits for severity models."""
import hashlib
import json
import re

from scipy.sparse import hstack
from sklearn.feature_extraction import DictVectorizer
from sklearn.linear_model import LogisticRegression, SGDClassifier
from sklearn.model_selection import StratifiedGroupKFold
from sklearn.svm import LinearSVC

from impact_text import clean, features, group_key
from severity import CUES, training_examples


def key(row):
    fields = ("source", "category", "industry", "title", "description")
    return hashlib.sha256("\0".join(row[k] for k in fields).encode()).hexdigest()


# Indicators are extracted from the input, never the rule decision or its rationale.
PATTERNS = {
    "ransomware": r"\bransomware\b",
    "phishing": r"\b(?:phishing|business email compromise)\b",
    "availability": r"\b(?:ddos|denial.of.service|outages?|downtime|offline)\b",
    "credentials": r"\b(?:passwords?|credentials?|logins?)\b",
    "sensitive": r"\b(?:medical records?|pii|phi|personal information|credit cards?)\b",
    "access": r"\b(?:intrusion|unauthori[sz]ed access|defaced)\b",
    "loss": r"\b(?:lost|stole|theft of|loss of)\s+(?:about |over )?[$€£]\d",
    "duration": r"\b\d+(?:\.\d+)? (?:hours?|minutes?|days?)\b",
    "scale": r"\b[\d,.]+\s+(?:(?:million|thousand|billion) )?(?:customers|users|records|patients|accounts|people)\b",
}
PATTERNS = {k: re.compile(v) for k, v in PATTERNS.items()}


def context(row):
    result = {k: row[k] for k in ("category", "industry") if row.get(k)}
    for name, regex in PATTERNS.items():
        if regex.search(row["text"]):
            result[name] = 1.0
    return result


def classifiers():
    opts = dict(class_weight="balanced", random_state=42)
    return {
        "Logistic": LogisticRegression(max_iter=1000, **opts),
        "SVM": LinearSVC(**opts),
        "SGD": SGDClassifier(loss="modified_huber", max_iter=2000, **opts),
    }


def matrices(train, other):
    vec = features(False)
    a = vec.fit_transform([r["text"] for r in train])
    b = vec.transform([r["text"] for r in other])
    meta = DictVectorizer()
    ma = meta.fit_transform([context(r) for r in train])
    mb = meta.transform([context(r) for r in other])
    return hstack([a, ma * .25], format="csr"), hstack([b, mb * .25], format="csr")


def prepare(raw, data):
    metadata = {}
    for source in ("cedb", "eurepoc"):
        for row in json.loads((data / (source + ".json")).read_bytes()):
            metadata[key(row)] = {k: row[k] for k in ("industry", "category")}
    rows = [json.loads(line) for line in raw.splitlines()]
    for row in rows:
        row.update(metadata[row["key"]])
        row["text"] = clean(row["text"])
    # Preserve the same unique-text ordering and group splits as severity.py.
    lookup = {r["text"]: r for r in rows if r["label"] in CUES}
    examples = training_examples(rows)
    train = [lookup[t] for t, _ in examples]
    x, y = zip(*examples)
    groups = [group_key(t) for t in x]
    split = StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=42)
    test, val, *_ = [set(i) for _, i in split.split(x, y, groups)]
    pool = set(range(len(train))) - test
    def subset(indices):
        return [train[i] for i in sorted(indices)]
    return rows, train, subset(pool - val), subset(val), subset(pool), subset(test)
