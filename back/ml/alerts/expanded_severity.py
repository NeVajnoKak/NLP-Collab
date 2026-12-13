"""Run from back/ with --export to publish the expanded ensemble predictions."""
import argparse
from collections import defaultdict, Counter
import hashlib
import json
import os
from pathlib import Path
import random
import subprocess

import numpy as np

from annotation_set import dashboard
from severity_features import classifiers, key, matrices
from check_reviews import load
from impact_text import clean, group_key


def features_for(row):
    return dict(row, text=clean(row["description"]))


def extra_examples(data, raw, pool):
    labels = {r["key"]: r["label"] for r in map(json.loads, raw.splitlines())
              if r["source"] == "cedb"}
    blocked = {group_key(r["text"]) for r in pool.values()}
    urls = {r["url"] for r in pool.values() if r["url"]}

    def digest(r):
        return hashlib.sha256(r["description"].strip().encode()).hexdigest()

    hashes = {digest(r) for r in pool.values()}
    similar = json.loads((data / "cedb_similarity.json").read_bytes())
    source = (data / "cedb.json").read_bytes()
    if hashlib.sha256(source).hexdigest() != similar["snapshot"]:
        raise ValueError("Stale similarity index")
    for pair in similar["pairs"]:
        if pair["a"] in hashes or pair["b"] in hashes:
            hashes.update((pair["a"], pair["b"]))
    groups = defaultdict(dict)
    for row in json.loads(source):
        label = labels[key(row)]
        if row["url"] in urls or digest(row) in hashes:
            continue
        example = features_for(row)
        group = group_key(example["text"])
        if group and group not in blocked:
            groups[group][label] = example
    candidates = [next(iter(g.items())) for g in groups.values() if len(g) == 1]
    random.Random(42).shuffle(candidates)
    counts = Counter()
    for label, row in candidates:
        if label in ("High", "Medium") and counts[label] < 800 and row["url"] not in urls:
            counts[label] += 1
            if row["url"]:
                urls.add(row["url"])
            yield row, label
    if sum(counts.values()) != 1600:
        raise ValueError(f"Insufficient distinct examples: {counts}")


def predict(examples, targets):
    rows, y = zip(*examples)
    x, z = matrices(rows, targets)
    models = classifiers()
    svm = models["SVM"].fit(x, y)
    scores = svm.decision_function(z)
    top = svm.classes_[scores.argmax(axis=1)]
    gap = np.sort(scores, axis=1)
    margin = gap[:, -1] - gap[:, -2]
    eligible = np.isin(top, ["High", "Medium"])
    logistic = models["Logistic"].fit(x, y).predict(z)
    return np.where(eligible & (margin >= .15) & (top == logistic), top, "Unknown")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--export", action="store_true")
    args = parser.parse_args()
    data = Path(os.getenv("CTI_DATA_DIR", "data"))
    train = load(data / "review/training.csv", 400)
    test = load(data / "review/evaluation.csv", 100)
    raw = subprocess.check_output(["go", "run", ".", "export-severity"])
    pool = {"CEDB-" + r["id"]: features_for(r) for r in dashboard(data, raw)}
    reviewed = train | test
    if (len(reviewed) != 500 or len({group_key(pool[i]["text"]) for i in reviewed}) != 500
            or any(not r["severity"].strip() for r in reviewed.values())):
        raise ValueError("Incomplete or overlapping review splits")
    other = [i for i in pool if i not in reviewed]
    targets = [pool[i] for i in [*test, *other]]
    examples = [(pool[i], r["severity"].strip()) for i, r in train.items()]
    extra = list(extra_examples(data, raw, pool))
    truth = np.array([r["severity"].strip() for r in test.values()])
    predictions = predict(examples + extra, targets)
    held_out = predictions[:len(test)]
    print("Draft agreement", int(sum(held_out == truth)), "of", len(test))
    print("Rated despite Unknown", int(sum((held_out != "Unknown") & (truth == "Unknown"))))
    # Exclude both review splits from dashboard estimates.
    estimates = {key(pool[i]): label for i, label in zip(other, predictions[len(test):])
                 if label in ("High", "Medium")}
    print("Estimates", len(estimates), Counter(estimates.values()))
    if args.export:
        target = data / "severity_expanded.json"
        tmp = target.with_suffix(".tmp")
        tmp.write_text(json.dumps(estimates), encoding="utf-8")
        tmp.replace(target)


if __name__ == "__main__":
    main()
