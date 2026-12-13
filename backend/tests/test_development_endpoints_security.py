
import os

import pytest
from fastapi.testclient import TestClient

os.environ.setdefault("OPENAI_API_KEY", "test-key")

from app.main import app  # noqa: E402


client = TestClient(app, raise_server_exceptions=False)


@pytest.mark.parametrize(
    "endpoint, request_options",
    [
        (
            "/documents/upload",
            {
                "files": {
                    "file": (
                        "test.pdf",
                        b"%PDF-1.4\n",
                        "application/pdf",
                    )
                }
            },
        ),
        (
            "/documents/chunks",
            {
                "files": {
                    "file": (
                        "test.pdf",
                        b"%PDF-1.4\n",
                        "application/pdf",
                    )
                }
            },
        ),
        (
            "/embeddings/test",
            {"params": {"text": "test"}},
        ),
        (
            "/search/test",
            {
                "files": {
                    "file": (
                        "test.pdf",
                        b"%PDF-1.4\n",
                        "application/pdf",
                    )
                }
            },
        ),
    ],
)
def test_development_endpoint_requires_authentication(
    endpoint,
    request_options,
):
    response = client.post(
        endpoint,
        **request_options,
    )

    assert response.status_code == 401
    assert response.json()["detail"] == (
        "Authentication required"
    )
