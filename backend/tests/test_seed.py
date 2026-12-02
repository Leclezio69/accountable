"""The sample data, as if run on several dates (spec 2.9, DATA-1, DATA-2)."""

import re
import sqlite3
import threading
import time
from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from backend import rules, settings
from backend.db import create_schema, make_engine
from backend.main import create_app
from backend.seed import DEALS, seed
from backend.tables import activities, contacts, deals, organizations

DATES = [date(2026, 11, 29), date(2027, 1, 1), date(2028, 2, 29)]
STAGE_CHANGE = re.compile(r"^Moved from (\w+) to (\w+)$")
STAGE_KEYS = {name: key for key, name in rules.STAGE_NAMES.items()}


@pytest.fixture
def seeded(tmp_path):
    """Returns a function that seeds a fresh database as if on `today` and returns every table's rows."""

    def run(today: date, name: str = "seed.db") -> dict[str, list]:
        engine = make_engine(tmp_path / name)
        create_schema(engine)
        with engine.begin() as conn:
            seed(conn, today)
        with engine.connect() as conn:
            rows = {
                table.name: list(conn.execute(select(table).order_by(table.c.id)))
                for table in (organizations, contacts, deals, activities)
            }
        engine.dispose()
        return rows

    return run


@pytest.mark.parametrize("today", DATES, ids=str)
def test_counts(seeded, today):
    rows = seeded(today)
    assert len(rows["organizations"]) == 15
    assert len(rows["contacts"]) == 50
    assert len(rows["deals"]) == 40
    logged = [a for a in rows["activities"] if a.type in ("note", "call", "email")]
    assert len(logged) == 100
    assert {a.type for a in logged} == {"note", "call", "email"}
    assert any(a.contact_id for a in logged) and any(a.deal_id for a in logged)
    assert all(today - timedelta(days=120) < a.occurred_at.astimezone().date() <= today for a in logged)


@pytest.mark.parametrize("today", DATES, ids=str)
def test_industries_stages_and_statuses(seeded, today):
    rows = seeded(today)
    assert len({o.industry for o in rows["organizations"]}) >= 8
    assert {d.stage for d in rows["deals"]} == set(rules.STAGE_NAMES)
    assert {c.status for c in rows["contacts"]} == {"lead", "qualified", "customer"}
    statuses = [c.status for c in rows["contacts"]]
    assert (statuses.count("lead"), statuses.count("qualified"), statuses.count("customer")) == (20, 15, 15)
    assert sum(1 for c in rows["contacts"] if c.organization_id is None) == 5
    assert all(5_000 <= d.value <= 150_000 and d.value % 500 == 0 for d in rows["deals"])


@pytest.mark.parametrize("today", DATES, ids=str)
def test_late_deals_and_follow_ups_whatever_the_day(seeded, today):
    rows = seeded(today)
    late = [d for d in rows["deals"] if rules.is_late(d.stage, d.close_date, today)]
    assert 3 <= len(late) <= 4
    assert all(3 <= (today - d.close_date).days <= 30 for d in late)

    open_follow_ups = [a for a in rows["activities"] if a.follow_up_date and not a.done]
    assert sum(1 for a in open_follow_ups if a.follow_up_date < today) >= 4
    assert sum(1 for a in open_follow_ups if a.follow_up_date == today) == 2
    assert sum(1 for a in open_follow_ups if today < a.follow_up_date <= today + timedelta(days=7)) == 5
    assert any(a.follow_up_date > today + timedelta(days=7) for a in open_follow_ups)
    assert any(a.done for a in rows["activities"] if a.follow_up_date)

    open_deals = [d for d in rows["deals"] if d.stage in rules.OPEN_STAGES and d not in late]
    assert all(1 <= (d.close_date - today).days <= 120 for d in open_deals)


@pytest.mark.parametrize("today", DATES, ids=str)
def test_won_deals(seeded, today):
    rows = seeded(today)
    won = [d for d in rows["deals"] if d.stage == "won"]
    assert sum(1 for d in won if d.close_date == today) == 1
    twelve_months_ago = date(today.year - 1, today.month, 1)
    assert all(twelve_months_ago < d.close_date <= today for d in won)
    status = {c.id: c.status for c in rows["contacts"]}
    assert all(d.main_contact_id and status[d.main_contact_id] == "customer" for d in won)
    customer_entries = {a.contact_id for a in rows["activities"] if a.type == "became_customer"}
    assert {d.main_contact_id for d in won} == customer_entries


@pytest.mark.parametrize("today", DATES, ids=str)
def test_furthest_stage_matches_the_stage_change_entries(seeded, today):
    rows = seeded(today)
    entries = [a for a in rows["activities"] if a.type == "stage_change"]
    assert all(a.follow_up_date is None for a in entries)
    for deal in rows["deals"]:
        path = ["new"]
        for entry in sorted((e for e in entries if e.deal_id == deal.id), key=lambda e: (e.occurred_at, e.id)):
            match = STAGE_CHANGE.match(entry.description)
            assert match, entry.description
            old, new = match.groups()
            assert STAGE_KEYS[old] == path[-1]
            path.append(STAGE_KEYS[new])
        assert path[-1] == deal.stage
        furthest = "new"
        for stage in path:
            furthest = rules.furthest_reached(furthest, stage)
        assert furthest == deal.furthest_stage, deal.name
    lost_at = {d.furthest_stage for d in rows["deals"] if d.stage == "lost"}
    assert len(lost_at) >= 3


@pytest.mark.parametrize("today", DATES, ids=str)
def test_probabilities_are_usual_apart_from_two_or_three(seeded, today):
    rows = seeded(today)
    by_hand = [d for d in rows["deals"] if d.probability != rules.USUAL_PROBABILITY[d.stage]]
    assert 2 <= len(by_hand) <= 3


def test_only_reserved_domains_and_phone_numbers(seeded):
    rows = seeded(DATES[0])
    assert all(re.fullmatch(r"https://[a-z0-9-]+\.example", o.website) for o in rows["organizations"])
    assert all(re.fullmatch(r"[a-z.]+@[a-z0-9-]+\.example", c.email) for c in rows["contacts"])
    assert all(re.fullmatch(r"\(\d{3}\) 555-01\d\d", c.phone) for c in rows["contacts"])


def test_each_column_has_a_set_order(seeded):
    rows = seeded(DATES[0])
    for stage in rules.STAGE_NAMES:
        column = sorted((d for d in rows["deals"] if d.stage == stage), key=lambda d: (d.position, d.id))
        assert len({d.position for d in column}) == len(column)
        assert [d.name for d in column] == [spec.name for spec in DEALS if spec.stage == stage]


def test_the_same_date_gives_the_same_records(seeded):
    def comparable(rows):
        return {
            table: [
                tuple(v for k, v in row._mapping.items() if k not in ("created_at", "updated_at")) for row in table_rows
            ]
            for table, table_rows in rows.items()
        }

    assert comparable(seeded(DATES[0], "first.db")) == comparable(seeded(DATES[0], "second.db"))


def test_the_seed_replaces_everything(tmp_path):
    engine = make_engine(tmp_path / "again.db")
    create_schema(engine)
    with engine.begin() as conn:
        seed(conn, DATES[0])
        conn.execute(organizations.insert().values(name="Added by hand"))
    with engine.begin() as conn:
        seed(conn, DATES[0])
    with engine.connect() as conn:
        names = [row.name for row in conn.execute(select(organizations.c.name))]
    assert len(names) == 15 and "Added by hand" not in names


def test_the_seed_works_while_the_app_and_another_reader_are_using_the_database(tmp_path):
    path = tmp_path / "running.db"
    app = create_app(path)
    app.dependency_overrides[settings.today] = lambda: DATES[0]
    with TestClient(app) as client:
        org = client.post("/api/organizations", json={"name": "Added while running"}).json()
        assert len(client.get("/api/organizations").json()) == 16

        # Another connection holds a read lock for a moment while the seed runs, as the running app might.
        reader = sqlite3.connect(path, isolation_level=None, check_same_thread=False)
        reader.execute("BEGIN")
        reader.execute("SELECT count(*) FROM deals").fetchone()
        release = threading.Timer(0.5, lambda: reader.execute("COMMIT"))
        release.start()

        cli_engine = make_engine(path)
        started = time.perf_counter()
        with cli_engine.begin() as conn:
            seed(conn, DATES[0])
        waited = time.perf_counter() - started
        cli_engine.dispose()
        release.join()
        reader.close()

        assert waited >= 0.4
        names = [o["name"] for o in client.get("/api/organizations").json()]
        assert len(names) == 15 and org["name"] not in names
    app.state.engine.dispose()
