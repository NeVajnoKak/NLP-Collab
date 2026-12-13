"""Four-class evaluation and conservative offline fallback for the Alerts page."""
from collections import Counter, defaultdict
import json
import os
import re
from pathlib import Path
import subprocess

import numpy as np
from sklearn.metrics import classification_report, confusion_matrix
from sklearn.model_selection import StratifiedKFold

from impact_text import clean, group_key
from severity import CUES, text_models

LEVELS = ("Critical", "High", "Medium", "Low")
UNVERIFIED = re.compile(r"\b(?:believed to|leak site|purported|unverified|alleged|rumored|rumoured)\b")


def examples(rows):
    # One example per normalized group prevents dates and numbers from
    # creating near-identical train/test rows. Skip conflicting labels.
    grouped = defaultdict(dict)
    for row in rows:
        label = row["label"]
        group = group_key(row["text"])
        if label in LEVELS and group:
            grouped[group].setdefault(label, row["text"])
    return [(text, label) for labels in grouped.values() if len(labels) == 1
            for label, text in labels.items()]


def fit(x, y):
    models = [model for _, model in text_models()]
    for model in models:
        model.fit(x, y)
    return models


def evaluate(x, y):
    splits = min(5, min(Counter(y).values()))
    if splits < 2:
        raise ValueError("Need two distinct examples in every class to evaluate")
    cv = StratifiedKFold(n_splits=splits, shuffle=True, random_state=42)
    results = {name: np.empty(len(x), dtype=object) for name, _ in text_models()}
    for train, test in cv.split(x, y):
        for name, model in zip(results, fit(x[train], y[train])):
            results[name][test] = model.predict(x[test])
    metrics = {"folds": splits, "order": LEVELS, "counts": dict(Counter(y)), "models": {}}
    for name, pred in results.items():
        report = classification_report(y, pred, labels=LEVELS, output_dict=True, zero_division=0)
        metrics["models"][name] = {
            "report": report, "confusion": confusion_matrix(y, pred, labels=LEVELS).tolist()}
        print(name, {label: round(report[label]["f1-score"], 3) for label in LEVELS})
    return metrics


def accept(text, label, probability, svm_label, gap):
    # Rare predictions remain research-only. Require both models and
    # impact evidence, using the gap between the top two multiclass scores.
    return (label in CUES and label == svm_label and probability >= .75 and gap >= .5
            and not UNVERIFIED.search(text) and bool(CUES[label].search(text)))


def predict(models, rows):
    if not rows:
        return {}
    lr, svm = models
    texts = [row["text"] for row in rows]
    probs = lr.predict_proba(texts)
    scores = svm.decision_function(texts)
    ordered = np.sort(scores, axis=1)
    gaps = ordered[:, -1] - ordered[:, -2]
    labels = lr.classes_[probs.argmax(axis=1)]
    votes = svm.classes_[scores.argmax(axis=1)]
    return {row["key"]: str(label)
            for row, label, p, vote, gap in zip(rows, labels, probs.max(axis=1), votes, gaps)
            if accept(row["text"], label, p, vote, gap)}


def run(raw, data):
    rows = [json.loads(line) for line in raw.splitlines()]
    for row in rows:
        row["text"] = clean(row["text"])
    x, y = map(np.asarray, zip(*examples(rows)))
    if set(y) != set(LEVELS):
        raise ValueError("Missing rule labels for one or more severity classes")
    print(Counter(y))
    report = evaluate(x, y)
    candidates = [r for r in rows if r["label"] == "Unknown" and len(r["text"].split()) >= 6]
    estimates = predict(fit(x, y), candidates)
    print("Accepted estimates", Counter(estimates.values()))
    for name, obj in (("four_class_metrics", report), ("severity_four", estimates)):
        target = data / (name + ".json")
        tmp = target.with_suffix(".tmp")
        tmp.write_text(json.dumps(obj, indent=2), encoding="utf-8")
        tmp.replace(target)


if __name__ == "__main__":
    run(subprocess.check_output(["go", "run", ".", "export-severity"]),
        Path(os.getenv("CTI_DATA_DIR", "data")))
