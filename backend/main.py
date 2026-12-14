from contextlib import asynccontextmanager
import hashlib
import hmac
import json
import os
from pathlib import Path
from typing import Literal

import joblib
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

MODEL_DIR = Path(__file__).resolve().parent / "models"
FEATURES = ["requested_amount", "borrow_frequency", "repayment_velocity"]

MIN_AMOUNT = 500.0
MAX_AMOUNT = 15000.0  # Tier 2 cap
LOW_THRESHOLD = 0.33
HIGH_THRESHOLD = 0.66
REJECTION_THRESHOLD = 0.50
POLICY_VERSION = "fundifi-policy-v1"
ORACLE_SECRET = os.getenv("FUNDIFI_ORACLE_SECRET", "local-development-only")

models: dict = {}


@asynccontextmanager
async def lifespan(_: FastAPI):
    try:
        models["risk"] = joblib.load(MODEL_DIR / "risk_model.pkl")
        models["kmeans"] = joblib.load(MODEL_DIR / "kmeans_model.pkl")
    except FileNotFoundError:
        models.clear()  # /predict-risk returns 503 until train_model.py is run
    yield
    models.clear()


app = FastAPI(title="FundiFi AI Risk API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:5173"],
    allow_methods=["POST", "GET"],
    allow_headers=["*"],
)


class RiskRequest(BaseModel):
    wallet_address: str = Field(pattern=r"^0x[a-fA-F0-9]{40}$")
    requested_amount: float = Field(ge=MIN_AMOUNT, le=MAX_AMOUNT)
    borrow_frequency: int = Field(ge=0, le=1000)
    repayment_velocity: float = Field(ge=0.0, le=1.0)


class RiskResponse(BaseModel):
    risk_score: float
    approved: bool
    risk_category: Literal["LOW", "MEDIUM", "HIGH"]
    policy_version: str
    rejection_reasons: list[str]


class AttestationRequest(BaseModel):
    wallet_address: str = Field(pattern=r"^0x[a-fA-F0-9]{40}$")
    escrow_address: str = Field(pattern=r"^0x[a-fA-F0-9]{40}$")
    chain_id: int = Field(gt=0)
    loan_id: int = Field(gt=0)
    requested_amount: float = Field(ge=MIN_AMOUNT, le=MAX_AMOUNT)
    risk_score: float = Field(ge=0.0, le=1.0)
    approved: bool
    risk_category: Literal["LOW", "MEDIUM", "HIGH"]


class AttestationResponse(BaseModel):
    payload: dict
    commitment: str
    signature: str
    policy_version: str


class HealthResponse(BaseModel):
    status: Literal["ok"]
    models_loaded: bool


@app.get("/health", response_model=HealthResponse)
def health() -> dict:
    return {"status": "ok", "models_loaded": bool(models)}


@app.post("/predict-risk", response_model=RiskResponse)
def predict_risk(req: RiskRequest) -> RiskResponse:
    if not models:
        raise HTTPException(status_code=503, detail="Models not loaded; run train_model.py first.")

    try:
        row = pd.DataFrame([[getattr(req, f) for f in FEATURES]], columns=FEATURES)
        score = float(models["risk"].predict_proba(row)[0, 1])

        km = models["kmeans"]
        scaled = km["scaler"].transform(row)
        cluster = int(km["model"].predict(scaled)[0])
        distance = float(km["model"].transform(scaled).min())
        bust_out = cluster in km["suspicious_clusters"] or distance > km["distance_threshold"]
    except Exception:
        raise HTTPException(status_code=500, detail="Risk inference failed.")

    if bust_out:
        score = max(score, 0.9)
    score = min(max(score, 0.0), 1.0)

    if score < LOW_THRESHOLD:
        category = "LOW"
    elif score < HIGH_THRESHOLD:
        category = "MEDIUM"
    else:
        category = "HIGH"

    rejection_reasons = []
    if not (MIN_AMOUNT <= req.requested_amount <= MAX_AMOUNT):
        rejection_reasons.append("AMOUNT_OUTSIDE_TIER_CAPS")
    if req.requested_amount < 500 or req.requested_amount > 15000:
        rejection_reasons.append("AMOUNT_OUTSIDE_TIER_CAPS")
    if score >= REJECTION_THRESHOLD:
        rejection_reasons.append("RISK_SCORE_AT_OR_ABOVE_REJECTION_THRESHOLD")
    if bust_out:
        rejection_reasons.append("BUST_OUT_ANOMALY")

    return RiskResponse(
        risk_score=round(score, 4),
        approved=not rejection_reasons,
        risk_category=category,
        policy_version=POLICY_VERSION,
        rejection_reasons=rejection_reasons,
    )


def _risk_category(score: float) -> Literal["LOW", "MEDIUM", "HIGH"]:
    if score < LOW_THRESHOLD:
        return "LOW"
    if score < HIGH_THRESHOLD:
        return "MEDIUM"
    return "HIGH"


@app.post("/create-attestation", response_model=AttestationResponse)
def create_attestation(req: AttestationRequest) -> AttestationResponse:
    category = _risk_category(req.risk_score)
    reasons = []
    if req.requested_amount < 500 or req.requested_amount > 15000:
        reasons.append("AMOUNT_OUTSIDE_TIER_CAPS")
    if req.risk_score >= REJECTION_THRESHOLD:
        reasons.append("RISK_SCORE_AT_OR_ABOVE_REJECTION_THRESHOLD")
    if req.risk_category != category:
        reasons.append("RISK_CATEGORY_MISMATCH")

    approved = not reasons
    if req.approved != approved:
        reasons.append("APPROVED_FLAG_MISMATCH")
        approved = False

    payload = {
        "kind": "fundifi-local-risk-attestation",
        "policy_version": POLICY_VERSION,
        "wallet_address": req.wallet_address.lower(),
        "escrow_address": req.escrow_address.lower(),
        "chain_id": req.chain_id,
        "loan_id": req.loan_id,
        "requested_amount": req.requested_amount,
        "risk_score": req.risk_score,
        "risk_category": req.risk_category,
        "approved": approved,
    }
    canonical = json.dumps(payload, sort_keys=True, separators=(",", ":")).encode()
    commitment = "0x" + hashlib.sha3_256(canonical).hexdigest()
    signature = hmac.new(ORACLE_SECRET.encode(), canonical, hashlib.sha256).hexdigest()
    return AttestationResponse(
        payload=payload,
        commitment=commitment,
        signature=signature,
        policy_version=POLICY_VERSION,
    )
