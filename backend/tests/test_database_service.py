from uuid import UUID

import pytest

from app.services import database_service


DOCUMENT_ID = UUID("11111111-1111-1111-1111-111111111111")
OWNER_ID = UUID("22222222-2222-2222-2222-222222222222")


class FakeCursor:
    def __init__(self, fetch_results, fail_chunks=False):
        self.fetch_results = iter(fetch_results)
        self.fail_chunks = fail_chunks
        self.executed = []
        self.chunk_rows = []

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        return False

    def execute(self, query, parameters=None):
        self.executed.append((query, parameters))

    def executemany(self, query, parameters):
        self.chunk_rows = list(parameters)
        if self.fail_chunks:
            raise RuntimeError("chunk insert failed")

    def fetchone(self):
        return next(self.fetch_results)


class FakeConnection:
    def __init__(self, cursor):
        self.fake_cursor = cursor
        self.commits = 0
        self.rollbacks = 0
        self.closed = 0
    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        return False

    def cursor(self):
        return self.fake_cursor

    def commit(self):
        self.commits += 1

    def rollback(self):
        self.rollbacks += 1

    def close(self):
        self.closed += 1


def sample_chunks():
    return [
        {
            "chunk_index": 0,
            "page_number": 1,
            "content": "First chunk",
            "embedding": [0.1] * 1536,
        },
        {
            "chunk_index": 1,
            "page_number": 2,
            "content": "Second chunk",
            "embedding": [0.2] * 1536,
        },
    ]


def test_document_and_chunks_commit_once(monkeypatch):
    cursor = FakeCursor([(DOCUMENT_ID, "guide.pdf")])
    connection = FakeConnection(cursor)
    monkeypatch.setattr(database_service, "get_connection", lambda: connection)

    document, created = database_service.create_document_with_chunks(
        filename="guide.pdf",
        file_hash="abc123",
        chunks=sample_chunks(),
        owner_id=OWNER_ID,
    )

    assert created is True
    assert document == {"id": str(DOCUMENT_ID), "filename": "guide.pdf"}
    assert len(cursor.chunk_rows) == 2
    assert connection.commits == 1
    assert connection.rollbacks == 0
    assert connection.closed == 1
    assert "ingestion_status = 'completed'" in cursor.executed[-1][0]


def test_concurrent_duplicate_returns_completed_document(monkeypatch):
    cursor = FakeCursor([None, (DOCUMENT_ID, "original.pdf")])
    connection = FakeConnection(cursor)
    monkeypatch.setattr(database_service, "get_connection", lambda: connection)

    document, created = database_service.create_document_with_chunks(
        filename="duplicate.pdf",
        file_hash="abc123",
        chunks=sample_chunks(),
        owner_id=OWNER_ID,
    )

    assert created is False
    assert document == {"id": str(DOCUMENT_ID), "filename": "original.pdf"}
    assert cursor.chunk_rows == []
    assert connection.commits == 1
    assert connection.rollbacks == 0

    assert len(cursor.executed) == 2

    insert_sql, insert_params = cursor.executed[0]
    lookup_sql, lookup_params = cursor.executed[1]

    assert "owner_id" in insert_sql.lower()
    assert OWNER_ID in insert_params

    assert "owner_id = %s" in lookup_sql.lower()
    assert lookup_params == ("abc123", OWNER_ID)


def test_chunk_failure_rolls_back_without_commit(monkeypatch):
    cursor = FakeCursor(
        [(DOCUMENT_ID, "guide.pdf")],
        fail_chunks=True,
    )
    connection = FakeConnection(cursor)
    monkeypatch.setattr(database_service, "get_connection", lambda: connection)

    with pytest.raises(RuntimeError, match="chunk insert failed"):
        database_service.create_document_with_chunks(
            filename="guide.pdf",
            file_hash="abc123",
            chunks=sample_chunks(),
            owner_id=OWNER_ID,
        )

    assert connection.commits == 0
    assert connection.rollbacks == 1
    assert connection.closed == 1


def test_get_document_filters_by_owner(monkeypatch):
    cursor = FakeCursor([
        (DOCUMENT_ID, "guide.pdf", "completed"),
    ])
    connection = FakeConnection(cursor)

    monkeypatch.setattr(
        database_service,
        "get_connection",
        lambda: connection,
    )

    document = database_service.get_document(
        document_id=DOCUMENT_ID,
        owner_id=OWNER_ID,
    )

    assert document == {
        "id": str(DOCUMENT_ID),
        "filename": "guide.pdf",
        "ingestion_status": "completed",
    }

    assert len(cursor.executed) == 1

    query, parameters = cursor.executed[0]

    assert "owner_id = %s" in query
    assert parameters == (DOCUMENT_ID, OWNER_ID)


def test_semantic_search_requires_document_owner(monkeypatch):
    cursor = FakeCursor([])
    cursor.fetchall = lambda: []

    connection = FakeConnection(cursor)
    monkeypatch.setattr(
        database_service,
        "get_connection",
        lambda: connection,
    )

    results = database_service.search_similar_chunks(
        query_embedding=[0.1] * 1536,
        document_id=str(DOCUMENT_ID),
        owner_id=OWNER_ID,
        limit=3,
    )

    assert results == []
    assert len(cursor.executed) == 1

    query, parameters = cursor.executed[0]

    normalized_query = " ".join(query.lower().split())

    assert "join documents" in normalized_query
    assert "owner_id = %s" in normalized_query
    assert str(DOCUMENT_ID) in parameters
    assert OWNER_ID in parameters


def test_keyword_search_requires_document_owner(monkeypatch):
    cursor = FakeCursor([])
    cursor.fetchall = lambda: []

    connection = FakeConnection(cursor)

    monkeypatch.setattr(
        database_service,
        "get_connection",
        lambda: connection,
    )

    results = database_service.search_chunks_by_keyword(
        query="October electricity bill",
        document_id=str(DOCUMENT_ID),
        owner_id=OWNER_ID,
        limit=5,
    )

    assert results == []
    assert len(cursor.executed) == 1

    query, parameters = cursor.executed[0]
    normalized_query = " ".join(query.lower().split())

    assert "join documents" in normalized_query
    assert "owner_id = %s" in normalized_query
    assert str(DOCUMENT_ID) in parameters
    assert OWNER_ID in parameters


def test_get_document_by_hash_filters_by_owner(monkeypatch):
    cursor = FakeCursor([
        (DOCUMENT_ID, "guide.pdf"),
    ])
    connection = FakeConnection(cursor)

    monkeypatch.setattr(
        database_service,
        "get_connection",
        lambda: connection,
    )

    document = database_service.get_document_by_hash(
        file_hash="abc123",
        owner_id=OWNER_ID,
    )

    assert document == {
        "id": str(DOCUMENT_ID),
        "filename": "guide.pdf",
    }

    assert len(cursor.executed) == 1

    query, parameters = cursor.executed[0]
    normalized_query = " ".join(query.lower().split())

    assert "owner_id = %s" in normalized_query
    assert parameters == ("abc123", OWNER_ID)


def test_document_creation_stores_owner_id(monkeypatch):
    cursor = FakeCursor([
        (DOCUMENT_ID, "guide.pdf"),
    ])
    connection = FakeConnection(cursor)

    monkeypatch.setattr(
        database_service,
        "get_connection",
        lambda: connection,
    )

    document, created = database_service.create_document_with_chunks(
        filename="guide.pdf",
        file_hash="abc123",
        chunks=sample_chunks(),
        owner_id=OWNER_ID,
    )

    assert created is True
    assert document["id"] == str(DOCUMENT_ID)

    insert_query, insert_parameters = cursor.executed[0]
    normalized_query = " ".join(insert_query.lower().split())

    assert "owner_id" in normalized_query
    assert OWNER_ID in insert_parameters

    assert connection.commits == 1
    assert connection.rollbacks == 0


def test_document_insert_uses_owner_scoped_conflict(monkeypatch):
    cursor = FakeCursor([
        (DOCUMENT_ID, "guide.pdf"),
    ])
    connection = FakeConnection(cursor)

    monkeypatch.setattr(
        database_service,
        "get_connection",
        lambda: connection,
    )

    document, created = database_service.create_document_with_chunks(
        filename="guide.pdf",
        file_hash="abc123",
        chunks=sample_chunks(),
        owner_id=OWNER_ID,
    )

    assert created is True

    insert_sql, parameters = cursor.executed[0]
    normalized_sql = " ".join(insert_sql.lower().split())

    assert "on conflict (owner_id, file_hash) do nothing" in normalized_sql
    assert OWNER_ID in parameters
    assert document["id"] == str(DOCUMENT_ID)
