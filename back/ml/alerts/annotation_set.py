"""Build a blinded severity review set from the CEDB four-class dashboard view."""
import argparse
from collections import Counter
import csv
import hashlib
import json
import os
from pathlib import Path
import random
import re
import subprocess

from severity_features import key
from impact_text import group_key, repair

RANK = {"Unknown": 0, "Low": 1, "Medium": 2, "High": 3, "Critical": 4}
FIELDS = ["incident_id", "severity", "justification", "description", "category",
          "industry", "date", "title"]
SEED = 42


def distinct(rows, field, levels):
    best = {}
    for r in rows:
        value = r[field].strip()
        if value and (value not in best or levels[r["id"]] > levels[best[value]["id"]]):
            best[value] = r
    return [r for r in rows if not r[field].strip() or best[r[field].strip()] is r]


def dashboard(data, raw):
    estimates = {}
    for name in ("four", "category", "weighted"):
        estimates.update(json.loads((data / f"severity_{name}.json").read_bytes()))
    labels = {r["key"]: r["label"] for r in map(json.loads, raw.splitlines())
              if r["source"] == "cedb"}
    rows = json.loads((data / "cedb.json").read_bytes())
    levels = {}
    for row in rows:
        k = key(row)
        label = labels[k]
        levels[row["id"]] = RANK[estimates.get(k, label) if label == "Unknown" else label]
    rows.sort(key=lambda r: r["id"])
    rows.sort(key=lambda r: r["date"], reverse=True)
    for field in ("url", "description"):
        rows = distinct(rows, field, levels)
    return [r for r in rows if not levels[r["id"]]]


def select(data, rows):
    rng = random.Random(SEED)
    rng.shuffle(rows)
    similar = json.loads((data / "cedb_similarity.json").read_bytes())
    if hashlib.sha256((data / "cedb.json").read_bytes()).hexdigest() != similar["snapshot"]:
        raise ValueError("Refresh the similarity index first")
    neighbors = {}
    for pair in similar["pairs"]:
        a, b = pair["a"], pair["b"]
        neighbors.setdefault(a, set()).add(b)
        neighbors.setdefault(b, set()).add(a)
    used, excluded, pool = set(), set(), []
    for row in rows:
        text = row["description"].strip()
        digest = hashlib.sha256(text.encode()).hexdigest()
        group = group_key(text.lower())
        if not group or group in used or digest in excluded:
            continue
        used.add(group)
        excluded.update(neighbors.get(digest, ()))
        pool.append(row)
    if len(pool) < 500:
        raise ValueError("Insufficient distinct reports")
    # Reserve evaluation before targeted sampling. These cues never assign labels.
    test, train, rest = pool[:100], pool[100:400], pool[400:]
    chosen = set()
    targeted = []
    for pattern in (r"\b(?:ambulances?|emergency|hospitals?|power grid|water supply|patient care|electricity|outages?)\b",
                    r"\b(?:blocked|foiled|thwarted|prevented|repelled|unsuccessful|attempted|intercepted|contained|failed)\b"):
        candidates = [r for r in rest if r["id"] not in chosen
                      and re.search(pattern, r["description"], re.I)][:50]
        targeted.append(len(candidates))
        train.extend(candidates)
        chosen.update(r["id"] for r in candidates)
    train.extend([r for r in rest if r["id"] not in chosen][:400-len(train)])
    rng.shuffle(train)
    return train, test, rng.sample(train, 50), targeted


def safe(value):
    # Keep Excel from interpreting source text as a formula.
    return "'" + value if value.lstrip().startswith(("=", "+", "-", "@")) else value


def write_csv(path, rows):
    with path.open("x", newline="", encoding="utf-8-sig") as stream:
        writer = csv.DictWriter(stream, fieldnames=FIELDS)
        writer.writeheader()
        for row in rows:
            record = {f: safe(re.sub(r"\S+", repair, row[f])) for f in FIELDS[3:]}
            writer.writerow(dict(record, incident_id="CEDB-" + row["id"]))


def build(data, raw, out):
    rows = dashboard(data, raw)
    train, test, overlap, targeted = select(data, rows)
    out.mkdir(parents=True, exist_ok=False)
    for name, sample in (("training", train), ("evaluation", test), ("second_review", overlap)):
        write_csv(out / (name + ".csv"), sample)
    summary = {"seed": SEED, "unknown_pool": len(rows), "targeted_training": targeted,
               "training": Counter(r["category"] for r in train),
               "evaluation": Counter(r["category"] for r in test)}
    (out / "sample.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(summary)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=Path("data/review"))
    args = parser.parse_args()
    if args.out.exists():
        parser.error("Choose a new --out directory to preserve existing reviews")
    build(Path(os.getenv("CTI_DATA_DIR", "data")),
          subprocess.check_output(["go", "run", ".", "export-severity"]), args.out)
