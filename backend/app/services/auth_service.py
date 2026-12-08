import os
from uuid import UUID

import jwt
from jwt import PyJWKClient
from jwt.exceptions import PyJWTError
from jwt.exceptions import PyJWKClientConnectionError


class AuthenticationError(Exception):
    """Raised when an access token is invalid or missing."""

class AuthenticationServiceUnavailable(Exception):
    """Raised when token verification infrastructure is unavailable."""



def verify_access_token(token: str) -> UUID:
    """
    Verify a Supabase Auth access token.

    Returns the authenticated user's UUID.
    Raises AuthenticationError for invalid tokens.
    Raises AuthenticationServiceUnavailable for JWKS connection failures.
    """
    supabase_url = os.getenv("SUPABASE_URL", "").rstrip("/")

    if not supabase_url:
        raise RuntimeError("SUPABASE_URL is not configured")

    issuer = f"{supabase_url}/auth/v1"
    jwks_url = f"{issuer}/.well-known/jwks.json"

    try:
        jwks_client = PyJWKClient(jwks_url)
        signing_key = jwks_client.get_signing_key_from_jwt(token)

        payload = jwt.decode(
            token,
            signing_key.key,
            algorithms=["ES256"],
            audience="authenticated",
            issuer=issuer,
            options={
                "require": ["exp", "iat", "sub", "aud", "iss"],
            },
        )

        if payload.get("role") != "authenticated":
            raise AuthenticationError("Invalid token role")

        return UUID(payload["sub"])

    except PyJWKClientConnectionError as error:
        raise AuthenticationServiceUnavailable(
            "Authentication verification is temporarily unavailable"
        ) from error

    except AuthenticationError:
        raise

    except (PyJWTError, ValueError, KeyError) as error:
        raise AuthenticationError(
            "Invalid or expired access token"
        ) from error
