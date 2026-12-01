"""The database engine. SQLite-only settings live here, so moving to Postgres changes this file and not the queries."""

from collections.abc import Iterator
from pathlib import Path

from fastapi import Request
from sqlalchemy import Connection, Engine, create_engine, event

from backend.tables import metadata

BUSY_TIMEOUT_MS = 15_000


def make_engine(path: Path) -> Engine:
    path.parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(f"sqlite:///{path}")

    @event.listens_for(engine, "connect")
    def _on_connect(dbapi_connection, _record) -> None:
        cursor = dbapi_connection.cursor()
        # The database does the deletes in TBL-5, so foreign keys must be on for every connection.
        cursor.execute("PRAGMA foreign_keys = ON")
        # The seed can run while the app is running, so wait for a lock instead of failing.
        cursor.execute(f"PRAGMA busy_timeout = {BUSY_TIMEOUT_MS}")
        cursor.close()

    return engine


def create_schema(engine: Engine) -> None:
    metadata.create_all(engine)


def connection(request: Request) -> Iterator[Connection]:
    """One transaction per request. Used with scope="function", so it commits before the response is sent (UI-3)."""
    with request.app.state.engine.begin() as conn:
        yield conn
