"""Deals through the API (DEAL-1 to DEAL-7, spec 2.4)."""

from datetime import timedelta

from backend.tables import contacts, deals
from backend.tests.conftest import TODAY

NEXT_MONTH = (TODAY + timedelta(days=30)).isoformat()


def new_deal(client, org, **fields):
    body = {"name": "Fleet tracking pilot", "organization_id": org, "value": 18_000, "close_date": NEXT_MONTH, **fields}
    return client.post("/api/deals", json=body)


def test_add_read_edit_and_delete(client, make):
    org = make.org("Harborline Freight")
    created = new_deal(client, org)
    assert created.status_code == 201
    deal = created.json()
    assert (deal["stage"], deal["probability"], deal["expected_revenue"]) == ("new", 10, 1_800)

    read = client.get(f"/api/deals/{deal['id']}").json()
    assert read["organization_name"] == "Harborline Freight"

    edited = client.patch(f"/api/deals/{deal['id']}", json={"value": 20_000, "name": "Fleet pilot"}).json()
    assert (edited["value"], edited["name"], edited["probability"]) == (20_000, "Fleet pilot", 10)

    assert client.delete(f"/api/deals/{deal['id']}").status_code == 204
    assert client.get(f"/api/deals/{deal['id']}").status_code == 404


def test_required_fields_are_checked(client):
    response = client.post("/api/deals", json={})
    assert response.status_code == 422
    assert set(response.json()["fields"]) == {"name", "organization_id", "value", "close_date"}

    empty = client.post("/api/deals", json={"name": "", "organization_id": None, "value": None, "close_date": None})
    assert empty.json()["fields"] == {
        "name": "This can't be empty",
        "organization_id": "This can't be empty",
        "value": "This can't be empty",
        "close_date": "This can't be empty",
    }


def test_the_organization_must_exist(client):
    response = client.post(
        "/api/deals", json={"name": "X", "organization_id": 999, "value": 1, "close_date": NEXT_MONTH}
    )
    assert response.status_code == 422
    assert "organization_id" in response.json()["fields"]


def test_the_value_is_a_whole_number_of_0_or_more(client, make):
    org = make.org()
    for value, message in [(-1, "Enter 0 or more"), (10.5, "Enter a whole number"), ("lots", "Enter a whole number")]:
        response = new_deal(client, org, value=value)
        assert response.status_code == 422
        assert response.json()["fields"]["value"] == message
    assert new_deal(client, org, value=0).status_code == 201


def test_the_probability_is_0_to_100(client, make):
    org = make.org()
    assert new_deal(client, org, probability=101).json()["fields"]["probability"] == "Enter 100 or less"
    assert new_deal(client, org, probability=-1).json()["fields"]["probability"] == "Enter 0 or more"
    assert new_deal(client, org, probability=0).json()["probability"] == 0
    assert new_deal(client, org, probability=100).json()["probability"] == 100


def test_a_main_contact_from_another_organization_is_rejected(client, make):
    org = make.org()
    elsewhere = make.contact(organization_id=make.org())
    response = new_deal(client, org, main_contact_id=elsewhere)
    assert response.status_code == 422
    assert "main_contact_id" in response.json()["fields"]

    deal = new_deal(client, org).json()
    assert client.patch(f"/api/deals/{deal['id']}", json={"main_contact_id": elsewhere}).status_code == 422


def test_the_list_includes_names_expected_revenue_and_the_late_flag(client, make):
    org = make.org("Tallgrass Outfitters")
    jordan = make.contact("Jordan Pike", org)
    make.deal(
        org,
        stage="proposal",
        value=33_500,
        main_contact_id=jordan,
        name="Point of sale upgrade",
        close_date=TODAY - timedelta(days=16),
    )
    make.deal(org, stage="won", value=29_000, name="Ecommerce storefront", close_date=TODAY - timedelta(days=100))
    make.deal(org, stage="new", value=7_500, name="On time", close_date=TODAY)

    rows = {row["name"]: row for row in client.get("/api/deals").json()}
    late = rows["Point of sale upgrade"]
    assert (late["organization_name"], late["main_contact_name"], late["expected_revenue"], late["late"]) == (
        "Tallgrass Outfitters",
        "Jordan Pike",
        16_750,
        True,
    )
    assert rows["Ecommerce storefront"]["late"] is False
    assert rows["On time"]["late"] is False
    assert rows["On time"]["main_contact_name"] is None


def test_a_patch_that_changes_the_stage_fills_in_what_it_leaves_out(client, make):
    deal = new_deal(client, make.org(), stage="negotiation").json()
    won = client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"}).json()
    assert (won["probability"], won["close_date"]) == (100, TODAY.isoformat())

    reopened = client.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal", "probability": 60}).json()
    assert (reopened["probability"], reopened["close_date"]) == (60, TODAY.isoformat())


def test_changing_the_stage_from_the_edit_form_follows_the_rules(client, make):
    org = make.org()
    contact = make.contact(organization_id=org)
    deal = new_deal(client, org, stage="proposal", main_contact_id=contact).json()
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"})
    assert make.row(contacts, contact).status == "customer"
    timeline = client.get(f"/api/deals/{deal['id']}/timeline").json()
    assert [e["description"] for e in timeline] == ["Moved from Proposal to Won"]


def test_move_works_as_the_rules_describe(client, make):
    org = make.org()
    contact = make.contact(organization_id=org)
    top = make.deal(org, stage="negotiation")
    bottom = make.deal(org, stage="negotiation")
    deal = new_deal(client, org, stage="proposal", main_contact_id=contact).json()

    moved = client.post(f"/api/deals/{deal['id']}/move", json={"stage": "negotiation", "before_id": top})
    assert moved.status_code == 200
    assert (moved.json()["stage"], moved.json()["probability"]) == ("negotiation", 75)
    assert make.column("negotiation") == [bottom, deal["id"], top]

    won = client.post(f"/api/deals/{deal['id']}/move", json={"stage": "won", "before_id": None}).json()
    assert (won["probability"], won["close_date"]) == (100, TODAY.isoformat())
    assert make.row(contacts, contact).status == "customer"


def test_move_rejects_an_unknown_before_id(client, make):
    deal_id = make.deal(stage="new")
    response = client.post(f"/api/deals/{deal_id}/move", json={"stage": "qualified", "before_id": 999})
    assert response.status_code == 422
    assert "before_id" in response.json()["fields"]
    assert "Refresh" in response.json()["message"]
    assert make.row(deals, deal_id).stage == "new"


def test_move_needs_a_known_stage(client, make):
    deal_id = make.deal()
    assert client.post(f"/api/deals/{deal_id}/move", json={"stage": "done", "before_id": None}).status_code == 422


def test_the_impact_counts_the_deals_activities(client, make):
    deal_id = make.deal()
    for _ in range(3):
        make.activity(deal_id=deal_id)
    assert client.get(f"/api/deals/{deal_id}/impact").json() == {"activities": 3}


def test_a_missing_deal_returns_404(client):
    assert client.get("/api/deals/999").status_code == 404
    assert client.patch("/api/deals/999", json={"value": 1}).status_code == 404
    assert client.post("/api/deals/999/move", json={"stage": "won", "before_id": None}).status_code == 404
    assert client.get("/api/deals/999/timeline").status_code == 404
    assert client.get("/api/deals/999/impact").status_code == 404
    assert client.delete("/api/deals/999").status_code == 404
