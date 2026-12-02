"""Speed with 3,000 of each record (RUN-4): queries don't grow with the rows, and each answer is under a second."""

import time
from contextlib import contextmanager
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import event, insert

from backend import settings
from backend.main import create_app
from backend.tables import STAGES, activities, contacts, deals, organizations
from backend.tests.conftest import TODAY

PATHS = [
    "/api/organizations",
    "/api/contacts",
    "/api/deals",
    "/api/organizations/1",
    "/api/contacts/1",
    "/api/deals/1",
    "/api/organizations/1/timeline",
    "/api/contacts/1/timeline",
    "/api/deals/1/timeline",
    "/api/dashboard",
]


def fill(engine, n: int) -> None:
    """n of each record. Thirty organizations share the contacts and deals, so their pages and timelines are busy."""
    busy = min(n, 30)
    now = datetime(2026, 11, 29, 12, tzinfo=UTC)
    with engine.begin() as conn:
        conn.execute(insert(organizations), [{"name": f"Organization {i}", "industry": "Retail"} for i in range(n)])
        conn.execute(
            insert(contacts),
            [
                {
                    "name": f"Contact {i}",
                    "email": f"c{i}@shop.example",
                    "organization_id": i % busy + 1,
                    "status": "lead",
                }
                for i in range(n)
            ],
        )
        conn.execute(
            insert(deals),
            [
                {
                    "name": f"Deal {i}",
                    "organization_id": i % busy + 1,
                    "main_contact_id": i % busy + 1,
                    "stage": STAGES[i % 6],
                    "value": 1_000 * (i % 150 + 5),
                    "probability": 50,
                    "close_date": TODAY + timedelta(days=i % 200 - 100),
                    "position": i,
                    "furthest_stage": "new" if STAGES[i % 6] == "lost" else STAGES[i % 6],
                }
                for i in range(n)
            ],
        )
        conn.execute(
            insert(activities),
            [
                {
                    "type": "note",
                    "contact_id": i % busy + 1 if i % 2 else None,
                    "deal_id": None if i % 2 else i % busy + 1,
                    "description": f"Activity {i}",
                    "occurred_at": now - timedelta(hours=i),
                    "follow_up_date": TODAY + timedelta(days=i % 30 - 15) if i % 5 == 0 else None,
                }
                for i in range(n)
            ],
        )


@contextmanager
def counting(engine):
    statements: list[str] = []

    def _count(_conn, _cursor, statement, *_args):
        statements.append(statement)

    event.listen(engine, "before_cursor_execute", _count)
    try:
        yield statements
    finally:
        event.remove(engine, "before_cursor_execute", _count)


def measure(tmp_path, n: int) -> dict[str, tuple[int, float]]:
    path = tmp_path / f"perf-{n}.db"
    path.touch()
    app = create_app(path)
    app.dependency_overrides[settings.today] = lambda: TODAY
    engine = app.state.engine
    fill(engine, n)
    results = {}
    with TestClient(app) as client:
        for url in PATHS:
            client.get(url)  # warm up
            with counting(engine) as statements:
                started = time.perf_counter()
                response = client.get(url)
                elapsed = time.perf_counter() - started
            assert response.status_code == 200, url
            results[url] = (len(statements), elapsed)
    engine.dispose()
    return results


@pytest.mark.parametrize("n", [3_000])
def test_lists_and_timelines_dont_grow_in_queries_and_answer_within_a_second(tmp_path, n):
    small = measure(tmp_path, 10)
    large = measure(tmp_path, n)
    for url in PATHS:
        small_queries, _ = small[url]
        large_queries, elapsed = large[url]
        assert large_queries == small_queries, f"{url}: {small_queries} queries with 10 rows, {large_queries} with {n}"
        assert elapsed < 1.0, f"{url} took {elapsed:.2f}s with {n} of each record"
