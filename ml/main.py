from datetime import datetime, timezone
from importlib.metadata import PackageNotFoundError, version
from fastapi import FastAPI
from pydantic import BaseModel

FRAMEWORK_ID = "pytorch"
PACKAGE_NAME = "torch"
app = FastAPI(title=f"Internal ML Service - {FRAMEWORK_ID}")

class PredictRequest(BaseModel):
    text: str


def package_version():
    try:
        return version(PACKAGE_NAME)
    except PackageNotFoundError:
        return "not-installed"

@app.get("/health")
def health():
    return {"status":"ok","service":"ml","framework":FRAMEWORK_ID,"package_version":package_version(),"public":False}

@app.post("/predict")
def predict(data: PredictRequest):
    score = min(max(len(data.text) / 120, 0.1), 0.99)
    return {
        "framework": FRAMEWORK_ID,
        "mode": "starter",
        "input": data.model_dump(),
        "prediction": {"label": "demo", "confidence": round(score, 2)},
        "note": "Replace starter logic with your real model/pipeline.",
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
