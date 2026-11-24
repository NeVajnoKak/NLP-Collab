# CTI research backend
Go 1.23+ standard-library HTTP API (replaces the minimal Gin scaffold) + Python 3.11+ ingestion and ML. The runtime requires no Go dependency downloads. Local research prototype: binds to 127.0.0.1 by default, no external DB required. Data is stored in atomic local JSON snapshots; raw corpora and original STIX bundle retained. Do not expose publicly without authentication, HTTPS, request limits and review of data licenses.

## Start from a terminal

```bash
cd back
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python sync.py cedb
python sync.py eurepoc
# Import research corpora and reference data (or run python sync.py all):
python sync.py annoctr
python sync.py smah
python sync.py ctinexus
python sync.py cyberner
python sync.py mitre
python sync.py gdelt
# Train real baseline and save evaluation artifacts:
python ml/train.py
python ml/ner.py
# Optional admin token to enable browser import buttons:
export CTI_ADMIN_TOKEN="$(python -c 'import secrets; print(secrets.token_urlsafe(32))')"
echo "$CTI_ADMIN_TOKEN"
export CTI_PYTHON="$PWD/.venv/bin/python"
go run .
```
`http://localhost:8000/health` is the health endpoint. Set `CTI_FRONTEND_ORIGIN` for different frontend URLs (comma separated; no wildcard). Set `PORT`, `CTI_BIND`, `CTI_DATA_DIR` if needed. Start from the back directory so `sync.py` can be located. Enter the admin token into the Data Sources page to run background imports. Never put the token in a NEXT_PUBLIC variable. Do not run CLI imports concurrently with browser imports.

### Dataset notes
- CEDB: official UMD October 2026 XLSX snapshot, downloaded from the University of Maryland publication link. For a new release, export CSV or XLSX from https://cybereventsdatabase.org/dashboard or the official UMD download and run `python sync.py cedb /path/to/export.csv`. Dates may be estimates. Only the target-country field populates the map. The source publishes monthly, not real-time attack telemetry.
- EuRepoC: fixed v1.3 Zenodo snapshot (2000–2024), use `python sync.py eurepoc /path/to/file.csv` for local import. Multiple countries per incident are counted once each; incident totals remain unique by ID within the selected source. Do not sum CEDB and EuRepoC because they may overlap and use different definitions. Unknown countries remain unmapped.
- AnnoCTR / CyberNER / CTINexus / SMAH: official repositories cloned under `data/raw/`. Source cards show file counts, not training examples. Corpus schemas and licenses differ; check licenses (SMAH data CC BY-NC 4.0; do not assume all corpora can be redistributed). No redistribution of raw corpora is included in these archives. SMAH relevance training uses frozen report-level splits and reports actual macro metrics. AnnoCTR NER uses its official JSON splits via python ml/ner.py and reports exact-span micro metrics. CyberNER and CTINexus are staged for further model-specific adapters, not trained automatically.
- MITRE: enterprise STIX reference catalog, separate from event statistics; downloaded original bundle includes relationships. The current graph is derived from structured incident rows, not inferred TTPs or Neo4j. MITRE attribution and incident linkage require additional evaluated extraction.
- GDELT: DOC 2.0 article metadata, not article text, not confirmed incidents. Publisher country is not victim country. Refresh manually or via an external scheduler, observing upstream rate limits. No unauthorized scraping.

### API
`GET /api/summary?source=cedb&country=USA&from=2024-01-01&to=2024-12-31&category=...&q=...`
`GET /api/incidents` same filters + `offset`, `limit` (max 200) or `format=csv` for all filtered records.
`GET /api/graph` same filters + optional `id` for record-backed relations.
`POST /api/analyze` with JSON {"text":"..."} runs local trained models and explicit MITRE ID lookup (not semantic mapping).
`GET /api/news`, `/api/attack`, `/api/metrics`, `/api/sources`, `/health`.
`POST /api/sync?source=all` or source ID with `Authorization: Bearer <CTI_ADMIN_TOKEN>`. Only allowlisted source IDs; no arbitrary URLs. Import runs asynchronously on YOUR local Go server (not ChatGPT).

### Limits and research integrity
No real datasets were downloadable in the build sandbox (network unavailable); run the importer on your machine. Import errors retain prior normalized snapshots and are shown on the dashboard. Source schemas may change: inspect reported header errors and update adapters if needed. No fabricated metrics, inferred attack origins, or synthetic attack counts. The scripts train relevance and AnnoCTR NER baselines; learned relation extraction and semantic ATT&CK mapping remain pending. No PostgreSQL or Neo4j service is configured in the original project, so persistence uses local snapshots. Historical data is separate from news discovery. For a public deployment add authorization to read endpoints as required, a proper datastore, job persistence, scheduled ingestion, and license-compliant access control.

## Test
`go test ./...` and `python -m py_compile sync.py ml/train.py ml/ner.py ml/analyze.py`. Tests use isolated synthetic fixtures solely for software behavior; no fixtures enter the real dashboard.
