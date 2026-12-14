from fastapi.testclient import TestClient
import numpy as np
import pytest

from backend.main import app, models


class FakeRiskModel:
    def __init__(self, score):
        self.score = score

    def predict_proba(self, _frame):
        return np.array([[1.0 - self.score, self.score]])


class FakeScaler:
    def transform(self, frame):
        return frame


class FakeKMeansModel:
    def __init__(self, cluster=0, distance=1.0):
        self.cluster = cluster
        self.distance = distance

    def predict(self, _scaled):
        return np.array([self.cluster])

    def transform(self, _scaled):
        return np.array([[self.distance]])


def install_models(risk_score=0.2, cluster=0, distance=1.0):
    models["risk"] = FakeRiskModel(risk_score)
    models["kmeans"] = {
        "scaler": FakeScaler(),
        "model": FakeKMeansModel(cluster, distance),
        "suspicious_clusters": [2],
        "distance_threshold": 1.95,
        "features": ["requested_amount", "borrow_frequency", "repayment_velocity"],
    }


def valid_request():
    return {
        "wallet_address": "0x" + "a" * 40,
        "requested_amount": 1000,
        "borrow_frequency": 2,
        "repayment_velocity": 0.8,
    }


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("wallet_address", "not-a-wallet"),
        ("requested_amount", 499),
        ("requested_amount", 15001),
        ("borrow_frequency", -1),
        ("borrow_frequency", 1001),
        ("repayment_velocity", -0.1),
        ("repayment_velocity", 1.1),
    ],
)
def test_request_validation_rejects_invalid_inputs(field, value):
    body = valid_request()
    body[field] = value

    client = TestClient(app)
    response = client.post("/predict-risk", json=body)

    assert response.status_code == 422


@pytest.mark.parametrize(
    ("score", "category"),
    [
        (0.32, "LOW"),
        (0.33, "MEDIUM"),
        (0.65, "MEDIUM"),
        (0.66, "HIGH"),
        (1.0, "HIGH"),
    ],
)
def test_risk_category_boundaries(score, category):
    install_models(risk_score=score)

    client = TestClient(app)
    response = client.post("/predict-risk", json=valid_request())

    assert response.status_code == 200
    assert response.json()["risk_category"] == category


def test_rejection_threshold_is_point_fifty():
    install_models(risk_score=0.50)

    client = TestClient(app)
    response = client.post("/predict-risk", json=valid_request())

    assert response.status_code == 200
    assert response.json()["approved"] is False
    assert "RISK_SCORE_AT_OR_ABOVE_REJECTION_THRESHOLD" in response.json()["rejection_reasons"]
    assert response.json()["policy_version"] == "fundifi-policy-v1"


def test_score_below_rejection_threshold_is_approved():
    install_models(risk_score=0.499)

    client = TestClient(app)
    response = client.post("/predict-risk", json=valid_request())

    assert response.status_code == 200
    assert response.json()["approved"] is True


def test_suspicious_cluster_forces_high_risk():
    install_models(risk_score=0.20, cluster=2, distance=1.0)

    client = TestClient(app)
    response = client.post("/predict-risk", json=valid_request())

    assert response.status_code == 200
    assert response.json()["risk_score"] == 0.9
    assert response.json()["risk_category"] == "HIGH"
    assert response.json()["approved"] is False


def test_distance_outlier_forces_high_risk():
    install_models(risk_score=0.20, cluster=0, distance=2.0)

    client = TestClient(app)
    response = client.post("/predict-risk", json=valid_request())

    assert response.status_code == 200
    assert response.json()["risk_score"] == 0.9
    assert response.json()["approved"] is False


def test_unavailable_models_returns_service_unavailable():
    models.clear()

    client = TestClient(app)
    response = client.post("/predict-risk", json=valid_request())

    assert response.status_code == 503


def test_health_reports_model_status():
    models.clear()

    client = TestClient(app)
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "models_loaded": False}


def test_policy_attestation_rejects_mismatched_score_and_category():
    client = TestClient(app)
    response = client.post("/create-attestation", json={
        "wallet_address": "0x" + "a" * 40,
        "escrow_address": "0x" + "b" * 40,
        "chain_id": 31337,
        "loan_id": 10,
        "requested_amount": 1000,
        "risk_score": 0.8,
        "approved": True,
        "risk_category": "LOW",
    })

    assert response.status_code == 200
    body = response.json()
    assert body["payload"]["approved"] is False
    assert body["commitment"].startswith("0x")
    assert len(body["commitment"]) == 66
    assert body["signature"]
