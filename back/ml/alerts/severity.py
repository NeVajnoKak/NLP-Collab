"""Run from back/ with Go on PATH. Produce optional, offline ML suggestions."""
import json
import os
import re
import subprocess
from collections import Counter
from pathlib import Path

from sklearn.metrics import f1_score
from sklearn.model_selection import StratifiedGroupKFold
from impact_text import clean, features, group_key
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.svm import LinearSVC


def text_models(hybrid=False):
    """Independent severity pipelines matching the relevance model settings."""
    classifiers = {
        "TF-IDF + Logistic Regression": LogisticRegression(
            max_iter=1000, class_weight="balanced", random_state=42
        ),
        "TF-IDF + Linear SVM": LinearSVC(class_weight="balanced", random_state=42),
    }
    for name, classifier in classifiers.items():
        yield name, make_pipeline(features(hybrid), classifier)


# Require impact language as well as agreement, to reduce forced binary guesses.
CUES = {
    "High": re.compile(r"\b(?:stole|stolen|theft|exfiltrat\w*|expos\w*|leaked|encrypted|compromised|disclosed)\b", re.I),
    "Medium": re.compile(r"\b(?:outage\w*|disrupt\w*|unavailable|inaccessible|offline|unauthori[sz]ed access|data breach|interrupted)\b", re.I),
}


def training_examples(rows):
    unique = {}
    for row in rows:
        if row["label"] in CUES and row["text"]:
            unique.setdefault(row["text"], set()).add(row["label"])
    # Conflicting weak labels cannot be resolved from identical text.
    return [(text, next(iter(labels))) for text, labels in unique.items() if len(labels) == 1]


def select_models(examples):
    x, y = zip(*examples)
    groups = [group_key(text) for text in x]
    folds = StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=42)
    holdout, validation, *_ = [set(idx) for _, idx in folds.split(x, y, groups)]
    pool = set(range(len(x))) - holdout
    train = pool - validation

    def evaluate(model, fit, score):
        model.fit([x[i] for i in sorted(fit)], [y[i] for i in sorted(fit)])
        indices = sorted(score)
        return f1_score([y[i] for i in indices], model.predict([x[i] for i in indices]),
                        average="macro")

    print("Unique rule labels:", Counter(y), "groups:", len(set(groups)))
    print("Training / validation / test:", len(train), len(validation), len(holdout))
    variants = [dict(text_models(False)), dict(text_models(True))]
    selected = {}
    for name in variants[0]:
        scores = [evaluate(v[name], train, validation) for v in variants]
        best = int(scores[1] > scores[0])
        model = variants[best][name]
        test = evaluate(model, pool, holdout)
        print(name, "validation word / hybrid:", [round(s, 4) for s in scores],
              "selected:", ("word", "hybrid")[best], "test rule agreement:", round(test, 4))
        selected[name] = model.fit(x, y)
    return selected


def main():
    raw = subprocess.check_output(["go", "run", ".", "export-severity"])
    rows = [json.loads(line) for line in raw.splitlines()]
    for row in rows:
        row["text"] = clean(row["text"])
    models = select_models(training_examples(rows))

    # The Go exporter removes uncertain sentences from Unknown reports only.
    candidates = [r for r in rows if r["label"] == "Unknown"
                  and len(r["text"].split()) >= 6]
    texts = [r["text"] for r in candidates]
    suggestions = {}
    if texts:
        logistic, svm = models.values()
        probabilities = logistic.predict_proba(texts)
        margins = svm.decision_function(texts)
        for row, probs, margin in zip(candidates, probabilities, margins):
            level = logistic.classes_[probs.argmax()]
            if (probs.max() >= 0.75 and abs(margin) >= 0.5
                    and level == svm.classes_[int(margin > 0)]
                    and CUES[level].search(row["text"])):
                suggestions[row["key"]] = str(level)

    for source in ("cedb", "eurepoc"):
        unknown = [r for r in rows if r["source"] == source and r["label"] == "Unknown"]
        print(source, len(unknown), "Unknown:", Counter(suggestions.get(r["key"], "abstain") for r in unknown))
    target = Path(os.getenv("CTI_DATA_DIR", "data")) / "severity_predictions.json"
    temporary = target.with_suffix(".tmp")
    temporary.write_text(json.dumps(suggestions), encoding="utf-8")
    temporary.replace(target)


if __name__ == "__main__":
    main()
