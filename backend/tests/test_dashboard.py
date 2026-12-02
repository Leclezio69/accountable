"""The dashboard's figures, from a known set of records and a fixed today of Nov 29, 2026 (DASH-1 to DASH-8)."""

from datetime import UTC, date, datetime

import pytest

from backend import rules


@pytest.fixture
def records(engine, make):
    """Nine deals and six follow-ups, with the figures worked out by hand in the tests below."""
    org = make.org()
    contact = make.contact(organization_id=org)
    make.deal(org, stage="new", value=10_000)
    make.deal(org, stage="new", value=15_000, probability=30)
    make.deal(org, stage="qualified", value=20_000)
    make.deal(org, stage="negotiation", value=41_001)
    make.deal(org, stage="won", value=30_000, close_date=date(2026, 11, 3))
    make.deal(org, stage="won", value=50_000, close_date=date(2026, 10, 31))
    make.deal(org, stage="won", value=7_000, close_date=date(2025, 12, 1))
    make.deal(org, stage="won", value=99_000, close_date=date(2025, 11, 30))
    lost = make.deal(org, stage="proposal", value=8_000)
    with engine.begin() as conn:
        rules.move_deal(conn, lost, "lost", None, date(2026, 11, 15), now=datetime(2026, 11, 15, 12, tzinfo=UTC))

    for day, done, description in [
        (date(2026, 11, 28), False, "Overdue yesterday"),
        (date(2026, 11, 1), False, "Overdue for weeks"),
        (date(2026, 11, 2), True, "Done already"),
        (date(2026, 11, 29), False, "Due today"),
        (date(2026, 12, 6), False, "In seven days"),
        (date(2026, 12, 7), False, "In eight days"),
    ]:
        make.activity(
            contact_id=contact,
            description=description,
            follow_up_date=day,
            done=done,
            occurred_at=datetime(2026, 10, 1, 12, tzinfo=UTC),
        )
    return {"org": org, "contact": contact}


@pytest.fixture
def dashboard(client, records):
    return client.get("/api/dashboard").json()


def test_open_pipeline_value_count_and_expected_revenue(dashboard):
    # 10,000 x 10 + 15,000 x 30 + 20,000 x 25 + 41,001 x 75 = 4,125,075, so $41,250.75, which rounds to $41,251.
    assert dashboard["open_pipeline"] == {"count": 4, "value": 86_001, "expected_revenue": 41_251}


def test_pipeline_by_stage(dashboard):
    assert [(s["stage"], s["count"], s["value"], s["expected_revenue"]) for s in dashboard["by_stage"]] == [
        ("new", 2, 25_000, 5_500),
        ("qualified", 1, 20_000, 5_000),
        ("proposal", 0, 0, 0),
        ("negotiation", 1, 41_001, 30_751),
    ]


def test_won_this_month_and_last_month(dashboard):
    assert dashboard["won_this_month"] == {"month": "2026-11-01", "count": 1, "value": 30_000}
    assert dashboard["won_last_month"] == {"month": "2026-10-01", "count": 1, "value": 50_000}


def test_overdue_and_due_today_counts(dashboard):
    assert dashboard["follow_up_counts"] == {"overdue": 2, "due_today": 1}


def test_twelve_months_of_revenue_and_deals_won_including_empty_months(dashboard):
    months = dashboard["won_by_month"]
    assert [m["month"] for m in months] == [
        "2025-12-01",
        "2026-01-01",
        "2026-02-01",
        "2026-03-01",
        "2026-04-01",
        "2026-05-01",
        "2026-06-01",
        "2026-07-01",
        "2026-08-01",
        "2026-09-01",
        "2026-10-01",
        "2026-11-01",
    ]
    by_month = {m["month"]: (m["count"], m["value"]) for m in months}
    assert by_month["2025-12-01"] == (1, 7_000)
    assert by_month["2026-10-01"] == (1, 50_000)
    assert by_month["2026-11-01"] == (1, 30_000)
    assert sum(count for count, _ in by_month.values()) == 3
    assert by_month["2026-06-01"] == (0, 0)


def test_the_funnel_counts_each_deal_up_to_its_furthest_stage(dashboard):
    # The lost deal reached Proposal, so it counts at New, Qualified and Proposal.
    assert [(s["stage"], s["count"], s["value"], s["share"]) for s in dashboard["funnel"]] == [
        ("new", 9, 280_001, 100),
        ("qualified", 7, 255_001, 91),
        ("proposal", 6, 235_001, 84),
        ("negotiation", 5, 227_001, 81),
        ("won", 4, 186_000, 66),
    ]


def test_only_follow_ups_that_arent_done_soonest_first(dashboard):
    assert [f["description"] for f in dashboard["follow_ups"]] == [
        "Overdue for weeks",
        "Overdue yesterday",
        "Due today",
        "In seven days",
        "In eight days",
    ]
    assert all(f["contact"] is not None for f in dashboard["follow_ups"])


def test_the_15_newest_entries_including_stage_changes(client, records, make):
    for day in range(1, 21):
        make.activity(
            contact_id=records["contact"], description=f"Day {day}", occurred_at=datetime(2026, 11, day, 9, tzinfo=UTC)
        )
    recent = client.get("/api/dashboard").json()["recent"]
    assert len(recent) == 15
    descriptions = [e["description"] for e in recent]
    assert descriptions[:5] == ["Day 20", "Day 19", "Day 18", "Day 17", "Day 16"]
    assert "Moved from Proposal to Lost" in descriptions
    times = [e["occurred_at"] for e in recent]
    assert times == sorted(times, reverse=True)


def test_a_deal_won_just_before_shows_up(client, records, make):
    deal_id = make.deal(records["org"], stage="negotiation", value=12_500, main_contact_id=records["contact"])
    before = client.get("/api/dashboard").json()

    client.post(f"/api/deals/{deal_id}/move", json={"stage": "won", "before_id": None})
    after = client.get("/api/dashboard").json()

    assert after["won_this_month"]["count"] == before["won_this_month"]["count"] + 1
    assert after["won_this_month"]["value"] == before["won_this_month"]["value"] + 12_500
    assert after["open_pipeline"]["value"] == before["open_pipeline"]["value"] - 12_500
    assert after["funnel"][-1]["count"] == before["funnel"][-1]["count"] + 1
    assert {e["type"] for e in after["recent"][:2]} == {"stage_change", "became_customer"}


def test_a_new_follow_up_due_today_shows_up(client, records):
    before = client.get("/api/dashboard").json()["follow_up_counts"]["due_today"]
    client.post(
        "/api/activities",
        json={
            "type": "call",
            "contact_id": records["contact"],
            "description": "Call back",
            "follow_up_date": "2026-11-29",
        },
    )
    assert client.get("/api/dashboard").json()["follow_up_counts"]["due_today"] == before + 1


def test_an_empty_database(client):
    body = client.get("/api/dashboard").json()
    assert body["open_pipeline"] == {"count": 0, "value": 0, "expected_revenue": 0}
    assert [s["share"] for s in body["funnel"]] == [0, 0, 0, 0, 0]
    assert body["recent"] == [] and body["follow_ups"] == []
