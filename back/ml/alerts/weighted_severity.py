"""Validation-selected abstaining ensemble. Run from back/ with Go on PATH."""
import json
import os
import subprocess
from itertools import product
from pathlib import Path

import numpy as np

from severity_features import classifiers, matrices, prepare
from severity import CUES

# Order: Logistic Regression, Linear SVM, SGD. A vote below its threshold
# contributes zero; weights never get renormalized after abstentions.
WEIGHTS = [(25, 35, 40), (30, 40, 30), (35, 30, 35), (34, 33, 33)]
CONTROL = (.75, .5, WEIGHTS[0], 100)


def signals(fit, rows):
    x, z = matrices(fit, rows)
    y = [r["label"] for r in fit]
    models = classifiers()
    lr, svm, sgd = [models[k].fit(x, y) for k in ("Logistic", "SVM", "SGD")]
    probabilities = lr.predict_proba(z)
    margins = svm.decision_function(z)
    votes = np.column_stack((lr.classes_[probabilities.argmax(axis=1)],
                             svm.classes_[(margins > 0).astype(int)], sgd.predict(z)))
    eligible = {label: np.array([len(r["text"].split()) >= 6 and bool(pattern.search(r["text"]))
                                for r in rows]) for label, pattern in CUES.items()}
    return votes, probabilities.max(axis=1), abs(margins), eligible


def predict(inputs, config):
    votes, probability, margin, eligible = inputs
    cutoff, distance, weights, minimum = config
    valid = np.column_stack((probability >= cutoff, margin >= distance,
                             np.ones(len(votes), dtype=bool)))
    result = np.full(len(votes), "Unknown", dtype="<U7")
    for label in CUES:
        support = ((votes == label) & valid) @ np.asarray(weights)
        result[eligible[label] & (support >= minimum)] = label
    return result


def measure(rows, inputs, config):
    truth = np.array([r["label"] for r in rows])
    pred = predict(inputs, config)
    accepted = pred != "Unknown"
    precision = {}
    for level in CUES:
        mask = pred == level
        precision[level] = float(np.mean(truth[mask] == level)) if mask.any() else 0.
    return dict(config=config, accepted=int(accepted.sum()), total=len(rows),
                correct=int((pred == truth).sum()), precision=precision)


def tune(rows, inputs):
    control = measure(rows, inputs, CONTROL)
    runs = [measure(rows, inputs, config) for config in product(
        (.75, .70, .65), (.50, .425, .35), WEIGHTS, (65, 70, 75, 100))]
    # Prefer coverage subject to a predeclared two-point tolerance per class.
    eligible = [r for r in runs if all(r["precision"][k] >= control["precision"][k] - .02
                                      for k in CUES)]
    best = max(eligible, key=lambda r: (r["accepted"], r["correct"], r["config"][:2]))
    return best, runs


def run(raw, data):
    rows, train, fit, val, pool, test = prepare(raw, data)
    best, grid = tune(val, signals(fit, val))
    held = signals(pool, test)
    report = {"validation": best, "validation_grid": grid,
              "test_control": measure(test, held, CONTROL),
              "test_selected": measure(test, held, best["config"])}
    print(best, report["test_control"], report["test_selected"], sep="\n")
    unknown = [r for r in rows if r["label"] == "Unknown" and len(r["text"].split()) >= 6]
    estimates = {}
    if unknown:
        levels = predict(signals(train, unknown), best["config"])
        estimates = {r["key"]: str(level) for r, level in zip(unknown, levels) if level in CUES}
    for name, values in (("weighted_metrics", report), ("severity_weighted", estimates)):
        target = data / (name + ".json")
        tmp = target.with_suffix(".tmp")
        tmp.write_text(json.dumps(values, indent=2), encoding="utf-8")
        tmp.replace(target)


if __name__ == "__main__":
    run(subprocess.check_output(["go", "run", ".", "export-severity"]),
        Path(os.getenv("CTI_DATA_DIR", "data")))
