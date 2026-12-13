
import os
from uuid import UUID

from fastapi.testclient import TestClient

os.environ.setdefault("OPENAI_API_KEY", "test-key")

from app import main  # noqa: E402
from app.dependencies import auth_dependency  # noqa: E402
from app.services import database_service  # noqa: E402


USER_A = UUID("11111111-1111-1111-1111-111111111111")
USER_B = UUID("22222222-2222-2222-2222-222222222222")

DOCUMENT_A = UUID("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa")
DOCUMENT_B = UUID("bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb")

client = TestClient(main.app, raise_server_exceptions=False)


def mock_authentication(monkeypatch):
    """Simulate two authenticated users without real JWTs."""

    def verify_token(token: str):
        if token == "user-a-token":
            return USER_A

        if token == "user-b-token":
            return USER_B

        raise auth_dependency.AuthenticationError(
            "Invalid token"
        )

    monkeypatch.setattr(
        auth_dependency,
        "verify_access_token",
        verify_token,
    )


def test_document_listing_requires_authentication():
    response = client.get("/documents")

    assert response.status_code == 401
    assert response.json() == {
        "detail": "Authentication required"
    }


def test_document_listing_rejects_invalid_token(
    monkeypatch,
):
    mock_authentication(monkeypatch)

    response = client.get(
        "/documents",
        headers={
            "Authorization": "Bearer invalid-token"
        },
    )

    assert response.status_code == 401


def test_users_receive_only_their_own_documents(
    monkeypatch,
):
    mock_authentication(monkeypatch)

    documents_by_owner = {
        USER_A: [
            {
                "document_id": str(DOCUMENT_A),
                "filename": "user-a.pdf",
            }
        ],
        USER_B: [
            {
                "document_id": str(DOCUMENT_B),
                "filename": "user-b.pdf",
            }
        ],
    }

    requested_owners = []

    def fake_list_documents(owner_id):
        requested_owners.append(owner_id)
        return documents_by_owner.get(owner_id, [])

    monkeypatch.setattr(
        main,
        "list_documents",
        fake_list_documents,
    )

    response_a = client.get(
        "/documents",
        headers={
            "Authorization": "Bearer user-a-token"
        },
        params={"owner_id": str(USER_B)},
    )

    response_b = client.get(
        "/documents",
        headers={
            "Authorization": "Bearer user-b-token"
        },
    )

    assert response_a.status_code == 200
    assert response_b.status_code == 200

    assert response_a.json() == {
        "documents": documents_by_owner[USER_A]
    }

    assert response_b.json() == {
        "documents": documents_by_owner[USER_B]
    }

    assert requested_owners == [USER_A, USER_B]

    assert "user-b.pdf" not in response_a.text
    assert "user-a.pdf" not in response_b.text


def test_document_listing_handles_empty_workspace(
    monkeypatch,
):
    mock_authentication(monkeypatch)

    monkeypatch.setattr(
        main,
        "list_documents",
        lambda owner_id: [],
    )

    response = client.get(
        "/documents",
        headers={
            "Authorization": "Bearer user-a-token"
        },
    )

    assert response.status_code == 200
    assert response.json() == {
        "documents": []
    }


def test_database_listing_filters_by_owner_and_status(
    monkeypatch,
):
    """Verify SQL filtering without accessing Supabase."""

    class FakeCursor:
        def __init__(self):
            self.query = None
            self.parameters = None

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def execute(self, query, parameters):
            self.query = query
            self.parameters = parameters

        def fetchall(self):
            return [
                (DOCUMENT_A, "user-a.pdf")
            ]

    class FakeConnection:
        def __init__(self, cursor):
            self.cursor_instance = cursor

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def cursor(self):
            return self.cursor_instance

    cursor = FakeCursor()
    connection = FakeConnection(cursor)

    monkeypatch.setattr(
        database_service,
        "get_connection",
        lambda: connection,
    )

    documents = database_service.list_documents(
        owner_id=USER_A,
    )

    assert documents == [
        {
            "document_id": str(DOCUMENT_A),
            "filename": "user-a.pdf",
        }
    ]

    assert "owner_id = %s" in cursor.query
    assert "ingestion_status = 'completed'" in cursor.query
    assert cursor.parameters == (USER_A,)
