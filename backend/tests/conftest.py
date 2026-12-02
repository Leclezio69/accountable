import itertools
import json
from datetime import UTC, date, datetime, timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import insert, select

from backend import rules, settings
from backend.main import create_app
from backend.tables import activities, contacts, deals, organizations

TODAY = date(2026, 11, 29)
RULE_CASES = json.loads((Path(__file__).resolve().parents[2] / "shared" / "rule-cases.json").read_text())


@pytest.fixture
def db_path(tmp_path):
    return tmp_path / "test.db"


@pytest.fixture
def app(db_path):
    # An empty file means "an existing database", so the app creates the schema without the sample data.
    db_path.touch()
    app = create_app(db_path)
    app.dependency_overrides[settings.today] = lambda: TODAY
    yield app
    app.state.engine.dispose()


@pytest.fixture
def engine(app):
    return app.state.engine


@pytest.fixture
def client(app):
    with TestClient(app) as client:
        yield client


class Maker:
    """Small helpers for making records straight in the database. Deals go through the rules module."""

    def __init__(self, engine):
        self.engine = engine
        self._numbers = itertools.count(1)

    def _name(self, kind: str) -> str:
        return f"{kind} {next(self._numbers)}"

    def org(self, name: str | None = None, **fields) -> int:
        with self.engine.begin() as conn:
            return conn.execute(
                insert(organizations)
                .values(name=name or self._name("Organization"), **fields)
                .returning(organizations.c.id)
            ).scalar_one()

    def contact(
        self, name: str | None = None, organization_id: int | None = None, status: str = "lead", **fields
    ) -> int:
        with self.engine.begin() as conn:
            return conn.execute(
                insert(contacts)
                .values(name=name or self._name("Contact"), organization_id=organization_id, status=status, **fields)
                .returning(contacts.c.id)
            ).scalar_one()

    def deal(
        self,
        organization_id: int | None = None,
        stage: str = "new",
        value: int = 10_000,
        close_date: date = TODAY + timedelta(days=30),
        main_contact_id: int | None = None,
        probability: int | None = None,
        name: str | None = None,
        now: datetime | None = None,
    ) -> int:
        if organization_id is None:
            organization_id = self.org()
        with self.engine.begin() as conn:
            return rules.create_deal(
                conn,
                name=name or self._name("Deal"),
                organization_id=organization_id,
                stage=stage,
                value=value,
                close_date=close_date,
                main_contact_id=main_contact_id,
                probability=probability,
                now=now,
            )

    def activity(
        self,
        contact_id: int | None = None,
        deal_id: int | None = None,
        description: str | None = None,
        occurred_at: datetime | None = None,
        follow_up_date: date | None = None,
        done: bool = False,
        type: str = "note",
    ) -> int:
        with self.engine.begin() as conn:
            return conn.execute(
                insert(activities)
                .values(
                    type=type,
                    contact_id=contact_id,
                    deal_id=deal_id,
                    description=description or self._name("Activity"),
                    occurred_at=occurred_at or datetime(2026, 11, 20, 15, 0, tzinfo=UTC),
                    follow_up_date=follow_up_date,
                    done=done,
                )
                .returning(activities.c.id)
            ).scalar_one()

    def row(self, table, id_: int):
        with self.engine.connect() as conn:
            return conn.execute(select(table).where(table.c.id == id_)).one()

    def column(self, stage: str) -> list[int]:
        """Deal ids in a column, top first."""
        with self.engine.connect() as conn:
            return list(
                conn.execute(
                    select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id)
                ).scalars()
            )

    def entries(self, **where) -> list:
        """Activities matching column=value pairs, oldest first."""
        with self.engine.connect() as conn:
            query = select(activities).order_by(activities.c.id)
            for key, value in where.items():
                query = query.where(activities.c[key] == value)
            return list(conn.execute(query))


@pytest.fixture
def make(engine):
    return Maker(engine)
