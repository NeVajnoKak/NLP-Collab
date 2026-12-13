"""Check review progress without changing the CSV files."""
import csv
import sys
from pathlib import Path
from annotation_set import FIELDS, RANK


def load(path, size):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        reader = csv.DictReader(stream)
        if reader.fieldnames != FIELDS:
            raise ValueError(f"Unexpected columns in {path}")
        rows = list(reader)
    result = {}
    for row in rows:
        key = row["incident_id"]
        level = row["severity"].strip()
        reason = row["justification"].strip()
        if not key or key in result or not row["description"].strip():
            raise ValueError(f"{path}: missing description or missing/duplicate ID {key}")
        if (level and level not in RANK) or bool(level) != bool(reason):
            raise ValueError(f"{path}: check severity and justification for {key}")
        result[key] = row
    if len(result) != size:
        raise ValueError(f"{path}: expected {size} records")
    print(path.name, sum(bool(r["severity"].strip()) for r in rows), "reviewed of", size)
    return result


def check(directory):
    train = load(directory / "training.csv", 400)
    test = load(directory / "evaluation.csv", 100)
    second = load(directory / "second_review.csv", 50)
    if train.keys() & test.keys() or not second.keys() <= train.keys():
        raise ValueError("Review IDs overlap incorrectly")
    if len({r["description"] for r in [*train.values(), *test.values()]}) != 500:
        raise ValueError("Repeated descriptions in training or evaluation")
    for key, row in second.items():
        if row["description"] != train[key]["description"]:
            raise ValueError(f"Changed description for {key}")
        a, b = row["severity"].strip(), train[key]["severity"].strip()
        if a and b and a != b:
            print("Discuss disagreement:", key)


if __name__ == "__main__":
    check(Path(sys.argv[1] if len(sys.argv) > 1 else "data/review"))
