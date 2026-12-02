"""Activities through the API (ACT-1, ACT-3, STG-7)."""

from datetime import UTC, datetime

from backend.tables import activities


def log(client, **fields):
    return client.post(
        "/api/activities", json={"type": "call", "description": "Walked Dana through the contract", **fields}
    )


def test_an_activity_is_logged_on_a_contact_or_a_deal(client, make):
    contact = make.contact("Dana Ortiz")
    deal_id = make.deal(name="Fleet telematics")

    on_contact = log(client, contact_id=contact).json()
    assert on_contact["contact"] == {"id": contact, "name": "Dana Ortiz"}
    assert on_contact["deal"] is None
    assert on_contact["automatic"] is False
    assert on_contact["done"] is False

    on_deal = log(client, deal_id=deal_id, type="email").json()
    assert on_deal["deal"] == {"id": deal_id, "name": "Fleet telematics"}
    assert on_deal["type"] == "email"


def test_exactly_one_of_contact_and_deal_is_needed(client, make):
    contact, deal_id = make.contact(), make.deal()
    assert log(client).status_code == 422
    assert log(client, contact_id=contact, deal_id=deal_id).status_code == 422
    assert log(client, contact_id=999).status_code == 422
    assert log(client, deal_id=999).status_code == 422


def test_the_description_is_required_and_the_type_must_be_logged_by_hand(client, make):
    contact = make.contact()
    response = log(client, contact_id=contact, description="  ")
    assert response.status_code == 422
    assert response.json()["fields"] == {"description": "This can't be empty"}
    assert log(client, contact_id=contact, type="stage_change").status_code == 422


def test_when_it_happened_defaults_to_now_and_can_be_set(client, make):
    contact = make.contact()
    before = datetime.now(UTC)
    logged = log(client, contact_id=contact).json()
    assert datetime.fromisoformat(logged["occurred_at"]) >= before.replace(microsecond=0)

    set_ = log(client, contact_id=contact, occurred_at="2026-11-27T14:30:00-05:00").json()
    assert datetime.fromisoformat(set_["occurred_at"]) == datetime(2026, 11, 27, 19, 30, tzinfo=UTC)


def test_follow_up_dates_are_saved(client, make):
    contact = make.contact()
    logged = log(client, contact_id=contact, follow_up_date="2026-12-03").json()
    assert logged["follow_up_date"] == "2026-12-03"
    assert make.row(activities, logged["id"]).follow_up_date.isoformat() == "2026-12-03"


def test_an_activity_can_be_edited_including_done(client, make):
    contact = make.contact()
    logged = log(client, contact_id=contact, follow_up_date="2026-12-03").json()

    done = client.patch(f"/api/activities/{logged['id']}", json={"done": True}).json()
    assert done["done"] is True
    undone = client.patch(f"/api/activities/{logged['id']}", json={"done": False}).json()
    assert undone["done"] is False

    edited = client.patch(
        f"/api/activities/{logged['id']}",
        json={"type": "note", "description": "Updated", "occurred_at": "2026-11-20T09:00:00Z", "follow_up_date": None},
    ).json()
    assert (edited["type"], edited["description"], edited["follow_up_date"]) == ("note", "Updated", None)
    assert edited["occurred_at"].startswith("2026-11-20T09:00:00")

    assert client.patch(f"/api/activities/{logged['id']}", json={"description": ""}).status_code == 422


def test_an_activity_can_be_deleted(client, make):
    logged = log(client, contact_id=make.contact()).json()
    assert client.delete(f"/api/activities/{logged['id']}").status_code == 204
    assert client.delete(f"/api/activities/{logged['id']}").status_code == 404
    assert client.patch(f"/api/activities/{logged['id']}", json={"done": True}).status_code == 404


def test_automatic_entries_cant_be_changed_or_deleted(client, make):
    org = make.org()
    contact = make.contact(organization_id=org)
    deal_id = make.deal(org, stage="negotiation", main_contact_id=contact)
    client.post(f"/api/deals/{deal_id}/move", json={"stage": "won", "before_id": None})

    entries = client.get(f"/api/contacts/{contact}/timeline").json()
    assert {e["type"] for e in entries} == {"stage_change", "became_customer"}
    for entry in entries:
        assert entry["automatic"] is True
        response = client.patch(f"/api/activities/{entry['id']}", json={"description": "Edited"})
        assert response.status_code == 409
        assert "can't be changed" in response.json()["message"]
        assert client.delete(f"/api/activities/{entry['id']}").status_code == 409
    assert [e["description"] for e in client.get(f"/api/contacts/{contact}/timeline").json()] == [
        e["description"] for e in entries
    ]
