
from datetime import datetime, timedelta, timezone
from uuid import uuid4

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec

from app.services.auth_service import (
    AuthenticationError,
    verify_access_token,
)

from jwt.exceptions import PyJWKClientConnectionError

from app.services.auth_service import AuthenticationServiceUnavailable


ISSUER = "https://test-project.supabase.co/auth/v1"
USER_ID = str(uuid4())

PRIVATE_KEY = ec.generate_private_key(ec.SECP256R1())
PUBLIC_KEY = PRIVATE_KEY.public_key()


class FakeSigningKey:
    key = PUBLIC_KEY


def make_token(
    *,
    expires_in_seconds=3600,
    audience="authenticated",
    role="authenticated",
    issuer=ISSUER,
    subject=USER_ID,
    signing_key=PRIVATE_KEY,
):
    now = datetime.now(timezone.utc)

    return jwt.encode(
        {
            "sub": subject,
            "iss": issuer,
            "aud": audience,
            "role": role,
            "iat": now,
            "exp": now + timedelta(seconds=expires_in_seconds),
        },
        signing_key,
        algorithm="ES256",
        headers={"kid": "test-key"},
    )


@pytest.fixture(autouse=True)
def configure_auth(monkeypatch):
    monkeypatch.setenv(
        "SUPABASE_URL",
        "https://test-project.supabase.co",
    )

    class FakeJWKClient:
        def __init__(self, url):
            assert url == f"{ISSUER}/.well-known/jwks.json"

        def get_signing_key_from_jwt(self, token):
            return FakeSigningKey()

    monkeypatch.setattr(
        "app.services.auth_service.PyJWKClient",
        FakeJWKClient,
    )


def test_valid_token_returns_user_id():
    token = make_token()

    assert str(verify_access_token(token)) == USER_ID


def test_expired_token_is_rejected():
    token = make_token(expires_in_seconds=-60)

    with pytest.raises(AuthenticationError):
        verify_access_token(token)


def test_wrong_audience_is_rejected():
    token = make_token(audience="other")

    with pytest.raises(AuthenticationError):
        verify_access_token(token)


def test_wrong_issuer_is_rejected():
    token = make_token(
        issuer="https://other.supabase.co/auth/v1"
    )

    with pytest.raises(AuthenticationError):
        verify_access_token(token)


def test_wrong_role_is_rejected():
    token = make_token(role="anon")

    with pytest.raises(AuthenticationError):
        verify_access_token(token)


def test_invalid_signature_is_rejected():
    another_private_key = ec.generate_private_key(
        ec.SECP256R1()
    )

    token = make_token(signing_key=another_private_key)

    with pytest.raises(AuthenticationError):
        verify_access_token(token)


def test_invalid_user_id_is_rejected():
    token = make_token(subject="not-a-uuid")

    with pytest.raises(AuthenticationError):
        verify_access_token(token)


def test_malformed_token_is_rejected():
    with pytest.raises(AuthenticationError):
        verify_access_token("not.a.valid.jwt")


def test_missing_supabase_url_fails_closed(monkeypatch):
    monkeypatch.delenv("SUPABASE_URL")

    with pytest.raises(RuntimeError):
        verify_access_token(make_token())

def test_jwks_connection_failure_is_reported(monkeypatch):
    class UnavailableJWKClient:
        def __init__(self, url):
            pass

        def get_signing_key_from_jwt(self, token):
            raise PyJWKClientConnectionError(
                "Unable to retrieve public keys"
            )

    monkeypatch.setattr(
        "app.services.auth_service.PyJWKClient",
        UnavailableJWKClient,
    )

    with pytest.raises(AuthenticationServiceUnavailable):
        verify_access_token(make_token())