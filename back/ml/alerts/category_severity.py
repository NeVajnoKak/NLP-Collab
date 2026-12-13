"""Evaluate category-specific CEDB fallback votes without replacing prior estimates."""
import json
import os
import subprocess
from collections import Counter
from pathlib import Path

import numpy as np

from severity_features import prepare
from weighted_severity import CONTROL, predict, signals

CATEGORIES = ("Disruptive", "Exploitive", "Mixed")


def subset(rows, category):
    return [r for r in rows if r["source"] == "cedb" and r["category"] == category]


def eligible(rows):
    counts = Counter(r["label"] for r in rows)
    return min(counts["High"], counts["Medium"]) >= 30


def evaluate(fit, evaluation, config):
    global_votes = predict(signals(fit, evaluation), config)
    results = {}
    for category in CATEGORIES:
        local = subset(fit, category)
        indices = [i for i, r in enumerate(evaluation)
                   if r["source"] == "cedb" and r["category"] == category]
        if not eligible(local) or not indices:
            continue
        sample = [evaluation[i] for i in indices]
        truth = np.array([r["label"] for r in sample])
        baseline = global_votes[indices]
        specialist = predict(signals(local, sample), CONTROL)
        extra = (baseline == "Unknown") & (specialist != "Unknown")
        results[category] = {
            "training": dict(Counter(r["label"] for r in local)),
            "total": len(sample),
            "weighted_accepted": int(sum(baseline != "Unknown")),
            "weighted_correct": int(sum(baseline == truth)),
            "additional": int(extra.sum()),
            "additional_correct": int(sum(specialist[extra] == truth[extra])),
        }
    return results


def run(raw, data):
    config = json.loads((data / "weighted_metrics.json").read_bytes())["validation"]["config"]
    weighted = json.loads((data / "severity_weighted.json").read_bytes())
    rows, train, fit, val, pool, test = prepare(raw, data)
    validation = evaluate(fit, val, config)
    held = evaluate(pool, test, config)
    result = {}
    for category in CATEGORIES:
        local = subset(train, category)
        candidates = [r for r in subset(rows, category) if r["label"] == "Unknown"
                      and r["key"] not in weighted and len(r["text"].split()) >= 6]
        if not eligible(local) or not candidates:
            continue
        # Require all three local classifiers to agree, plus impact vocabulary.
        levels = predict(signals(local, candidates), CONTROL)
        result.update({r["key"]: str(v) for r, v in zip(candidates, levels) if v != "Unknown"})
        print(category, Counter(levels.tolist()))
    report = {"validation": validation, "held_out": held}
    print(json.dumps(report))
    for name, obj in (("category_metrics", report), ("severity_category", result)):
        path = data / (name + ".json")
        tmp = path.with_suffix(".tmp")
        tmp.write_text(json.dumps(obj, indent=2), encoding="utf-8")
        tmp.replace(path)


if __name__ == "__main__":
    run(subprocess.check_output(["go", "run", ".", "export-severity"]),
        Path(os.getenv("CTI_DATA_DIR", "data")))
