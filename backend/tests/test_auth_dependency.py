
from uuid import uuid4

from fastapi.testclient import TestClient

from app.main import app
from app.dependencies.auth_dependency import require_authenticated_user
from app.services.auth_service import (
    AuthenticationError,
    AuthenticationServiceUnavailable,
)

client = TestClient(app)


def test_missing_token_returns_401():
    response = client.get("/auth/me")

    assert response.status_code == 401
    assert response.json()["detail"] == "Authentication required"


def test_invalid_token_returns_401(monkeypatch):
    def reject_token(token: str):
        raise AuthenticationError("Invalid token")

    monkeypatch.setattr(
        "app.dependencies.auth_dependency.verify_access_token",
        reject_token,
    )

    response = client.get(
        "/auth/me",
        headers={"Authorization": "Bearer invalid-token"},
    )

    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid or expired access token"


def test_jwks_unavailable_returns_503(monkeypatch):
    def unavailable(token: str):
        raise AuthenticationServiceUnavailable("JWKS unavailable")

    monkeypatch.setattr(
        "app.dependencies.auth_dependency.verify_access_token",
        unavailable,
    )

    response = client.get(
        "/auth/me",
        headers={"Authorization": "Bearer example-token"},
    )

    assert response.status_code == 503
    assert response.json()["detail"] == (
        "Authentication service temporarily unavailable"
    )


def test_valid_token_returns_authenticated_user(monkeypatch):
    expected_user_id = uuid4()

    def accept_token(token: str):
        return expected_user_id

    monkeypatch.setattr(
        "app.dependencies.auth_dependency.verify_access_token",
        accept_token,
    )

    response = client.get(
        "/auth/me",
        headers={"Authorization": "Bearer example-token"},
    )

    assert response.status_code == 200
    assert response.json() == {
        "authenticated": True,
        "user_id": str(expected_user_id),
    }
