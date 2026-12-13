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

## ThreatBrief deployment — Vercel

Frontend origin: `https://threatbrief.mercy.science`; backend origin: `https://api.threatbrief.mercy.science`.

- Create the backend Vercel project with Root Directory `back` (or `.` if this folder is a separate repository). `Dockerfile.vercel` and `vercel.json` select the Container runtime (beta; subject to availability on your account). Do not use the Next.js preset for the backend.
- Copy the values from `.env.production.example` into backend Project Settings → Environment Variables → Production. Set the backend custom domain under Domains, and configure DNS using Vercel's instructions. Do not add a frontend URL as the backend domain.
- Set frontend `NEXT_PUBLIC_CTI_API_URL=https://api.threatbrief.mercy.science` in the frontend project, assign its custom domain and redeploy both projects. Do not add a trailing `/api` to the API URL.
- Production is snapshot-based: `CTI_ENABLE_SYNC=false` disables the background import endpoint and hides sync controls. Data in the container is not persistent across instances/deployments. Generate approved snapshots and trained artifacts locally and include them at build time. Only publish files whose data/model licenses allow the intended access and redistribution; do not commit raw corpora, secrets or untrusted model artifacts. `data/*.json` and `data/*.joblib` are gitignored: explicitly `git add -f` each permitted generated file that you intend to deploy, not the whole directory. `countries.json` is bundled; no actual incident or model snapshots were supplied. A new deployment is needed after updating snapshots. Match training and deployment Python/scikit-learn versions before loading joblib files.
- `/health` confirms API reachability, not availability of datasets. `/api/sources` reports dataset availability. CORS is not authentication; public inference and read endpoints need abuse controls and licensing review before open production use. Persistent storage and automated ingestion are not implemented in this snapshot version.

Local development:

```sh
cp .env.example .env
# Edit .env with your local settings and optional random token.
source .venv/bin/activate
set -a
source .env
set +a
go run .
```

Go reads the process environment, not .env automatically; the shell commands above export it. Vercel injects project settings automatically. To verify production CORS:

```sh
curl -i -X OPTIONS https://api.threatbrief.mercy.science/api/analyze \
  -H 'Origin: https://threatbrief.mercy.science' \
  -H 'Access-Control-Request-Method: POST' \
  -H 'Access-Control-Request-Headers: content-type'
```

Expect HTTP 204 and `Access-Control-Allow-Origin: https://threatbrief.mercy.science`.

## Vercel build-time ML training

The Dockerfile (also supplied as Dockerfile.vercel for legacy deployments) downloads the official SMAH-CTI and AnnoCTR training files during image construction and trains both models in a separate stage. Only four model/metric artifacts are copied into the runtime image. If downloads or training fail, the deployment build fails rather than advertising unavailable ML. Build cache may reuse unchanged successful training layers. To force re-training, redeploy without build cache if available.

Production settings: keep `CTI_DATA_DIR=/app/data`, `CTI_PYTHON=python3`, `CTI_ENABLE_SYNC=false`, and the existing frontend origin. Do not use `/tmp` with this snapshot configuration. No new secret is needed. Use the Container framework preset and the backend directory as the project root.

To train locally instead: install `requirements.txt`, then run `CTI_DATA_DIR=data python ml/prepare_training.py` in the backend directory. It fetches the required files and trains both models; the four outputs are written to `data/`. The Docker build runs its own training independently of local files.

Verify `/api/metrics` returns evaluated metrics for both classifiers and NER. POST JSON `{ "text": "A security report describes suspicious activity." }` to `/api/analyze` to check inference. Incident datasets are separate and must still be imported or deployed separately. This build does not implement automatic recurring training or persistent database writes.

Upstream sources: SMAH-CTI (CC BY-NC 4.0, https://github.com/davidmohaisen/SMAH-CTI) and AnnoCTR (CC BY-SA 4.0, https://github.com/boschresearch/anno-ctr-lrec-coling-2024). Intended for academic noncommercial use; review applicable redistribution terms for trained artifacts. AnnoCTR is pinned to the revision used by the public Hugging Face loader. SMAH main data is checked against the published release SHA256; if upstream changes, review the release before changing the checksum.

## Historical alerts

Open /alerts or select Alerts in the workspace. GET /api/alerts accepts the incident filters plus region (continent), level and offset. Pages contain up to 12 records. Severity counts cover the selection before filtering by level. The country filter refers to incident targets. Missing geographic metadata can exclude records from regional results.

The English rules in alerts.go select the highest matching impact across sentences. They use disruption of essential services for Critical, reported data theft, disclosure, encryption or financial theft for High, outages, defacement, account compromise or breach reports for Medium, and explicitly blocked attempts for Low. Unknown means no usable match. The summary extracts the opening sentence (up to 300 characters). Expand a report to check the matching sentence and source. These research heuristics have no measured accuracy and can miss impacts or misread reported claims. They run independently of the Python training artifacts.

### Structured incident context

When text rules return Unknown, context_impact.go checks the source category against reported consequences. CEDB Exploitive and EuRepoC theft or hijacking categories support access and disclosure checks. Disruptive and Disruption support availability checks. Mixed records can match either. Health Care and Social Assistance records also receive checks for urgent care interruptions and exposure of patient information. A category or organization name alone cannot assign severity. The alert includes the matched sentence. The original incident files remain unchanged.

### Experimental severity estimates

From back/ with Go on PATH and the project Python dependencies installed, run **python ml/alerts/severity.py**. This invokes **go run . export-severity** on both incident snapshots. The output data/severity_predictions.json contains content hashes and predicted levels only. Rebuild it after changing snapshots, rules or models. The hash includes source, category, industry, title and description. Use ml=0 to request rule-only operation.

The Alerts page requests **/api/alerts?ml=1** by default and offers a rules-only comparison. Other API clients retain rule-only behavior unless they opt in. Rules always take priority. The severity script independently selects TF-IDF features for logistic regression and a linear SVM. It trains independently on unique descriptions labeled High or Medium by rules. Critical and Low have too few examples. Candidates require both classifiers to agree, a logistic score of at least 0.75, an absolute SVM margin of at least 0.5, matching impact vocabulary and sentence-level uncertainty screening. These are experimental thresholds. A two-class model can still misclassify unrelated incidents.

The printed test macro F1 measures agreement with rule labels on a held-out grouped fold before refitting on all examples. The same wording can trigger rules and influence features. This metric cannot establish accuracy on Unknown records. Independent human review is needed before operational use.

### Measurements and model evaluation

The Alerts API supplies a measurements list when a sentence explicitly connects a quantity to exposed data, affected people, financial loss or interruption duration. The interface displays the original amount and supporting sentence. The quantity rules can raise a rating for a reported consequence. They preserve Critical ratings and avoid assigning Critical by magnitude alone. Their English patterns are conservative and can miss indirect wording.

The severity training script normalizes Unicode, whitespace and HTML entities and attempts reversible encoding repairs on individual words. Source snapshots stay unchanged. It excludes identical cleaned descriptions with conflicting rule labels. Five stratified group folds keep descriptions differing only in punctuation or quantities together. Three folds train each classifier, one selects word TF-IDF or combined word and character TF-IDF by macro F1, and one measures agreement with rule labels. Neither this metric nor the number of resolved incidents establishes real-world accuracy.

Run **python -m unittest discover -s tests** and **go test ./...** from back/ to check preprocessing and measurement behavior. Rebuild predictions with **python ml/alerts/severity.py**. This workflow uses scikit-learn without changing the original relevance or entity training scripts.

### Reviewing repeated reports

Alerts groups repeated URLs first (**uniqueSources=1**), then identical descriptions (**uniqueDescriptions=1**). Each pass trims outer whitespace, skips blank keys and keeps the highest severity, with the newest record breaking ties. Grouping follows dataset, geography, search and date filters and precedes severity filtering and pagination. Select **Show all incidents** to review repeated links and descriptions. API calls without either parameter retain the full incident view.

Run **python ml/alerts/duplicates.py** from back/ after importing or replacing incident snapshots. The script builds separate local similarity indexes for CEDB and EuRepoC. A missing or outdated index disables similarity counts for that source. Run **python tests/test_duplicates.py** to test the matching behavior.

The Alerts API counts selected incidents before pagination and the duplicate review filter. The API supports **match=exact**, **match=shared** and **match=similar**. Exact comparisons trim outer whitespace and skip blank fields. Extra copies count occurrences beyond the first, while the review filter displays all members of each repeated group. Link counts use distinct source URL field values without crawling or canonicalization. The separate news count uses distinct URLs in the entire news.json snapshot when available. Neither measure establishes how many full-text articles were collected.

For descriptions at least ten words long, the offline index compares distinct texts using word unigram and bigram TF-IDF and cosine similarity. Each unordered pair scoring at least 0.90 counts once. Comparisons use a representative incident for each distinct text. Shared links or near-identical descriptions may refer to separate events. Review flags do not merge records or change severity ratings.

### Rebuilding the CEDB expanded ensemble

From back/ with Go on PATH, run these commands in order after loading the incident snapshots.

1. Run **python ml/alerts/severity.py** for the baseline and **python ml/alerts/duplicates.py** for the similarity index.
2. Run **python ml/alerts/weighted_severity.py**, then **python ml/alerts/category_severity.py**, then **python ml/alerts/four_class.py**. The weighted vote uses logistic regression, linear SVM and SGD. Category and four-class models fill gaps in earlier predictions.
3. Follow REVIEW_GUIDE.md to prepare local review files if missing. Run **python ml/alerts/check_reviews.py**. Changed snapshots may require a new review sample.
4. Run **python ml/alerts/expanded_severity.py --export** to generate data/severity_expanded.json. Omit --export for evaluation only.

The CEDB Alerts page requests **ml=1&model=expanded**. After duplicate grouping, the final stage considers only remaining Unknown reports. Training uses 400 draft labels and 1,600 rule labels. Logistic regression and the linear SVM must agree on High or Medium and the top two SVM scores must differ by at least 0.15. Both review splits are excluded from the exported estimates. Agreement with 100 draft labels does not establish accuracy against independent human judgments. Local snapshots and review files are ignored by Git.
