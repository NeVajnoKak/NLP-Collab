FROM golang:1.25-bookworm AS build
WORKDIR /app
COPY go.mod *.go ./
COPY alerts/ ./alerts/
COPY internal/ ./internal/
RUN CGO_ENABLED=0 go build -trimpath -o /cti-server .

FROM python:3.12-slim-bookworm AS python-base
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 \
    OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 MKL_NUM_THREADS=1
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY sync.py ./
COPY ml/ ./ml/

FROM python-base AS training
ENV CTI_DATA_DIR=/training-data
RUN python ml/prepare_training.py

FROM python-base AS runtime
ENV CTI_BIND=0.0.0.0 CTI_PYTHON=python3 CTI_DATA_DIR=/app/data \
    CTI_ENABLE_SYNC=false PORT=8000
COPY data/ ./data/
COPY --from=training /training-data/relevance.joblib /app/data/relevance.joblib
COPY --from=training /training-data/ner.joblib /app/data/ner.joblib
COPY --from=training /training-data/metrics.json /app/data/metrics.json
COPY --from=training /training-data/ner_metrics.json /app/data/ner_metrics.json
COPY --from=build /cti-server /app/server
EXPOSE 8000
CMD ["/app/server"]
