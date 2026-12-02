"""Timelines (ACT-2, Concern 3)."""

from datetime import UTC, datetime


def at(day, hour=12):
    return datetime(2026, 11, day, hour, 0, tzinfo=UTC)


def descriptions(client, path):
    return [entry["description"] for entry in client.get(path).json()]


def test_a_deals_timeline_shows_its_own_entries(client, make):
    org = make.org()
    deal_id = make.deal(org)
    other = make.deal(org)
    make.activity(deal_id=deal_id, description="Ours", occurred_at=at(1))
    make.activity(deal_id=other, description="Theirs", occurred_at=at(2))
    assert descriptions(client, f"/api/deals/{deal_id}/timeline") == ["Ours"]


def test_a_contacts_timeline_adds_entries_on_deals_where_theyre_the_main_contact(client, make):
    org = make.org()
    dana = make.contact("Dana", org)
    other = make.contact("Other", org)
    deal_id = make.deal(org, main_contact_id=dana)
    make.activity(contact_id=dana, description="Called Dana", occurred_at=at(1))
    make.activity(deal_id=deal_id, description="Sent the quote", occurred_at=at(2))
    make.activity(contact_id=other, description="Not Dana", occurred_at=at(3))

    assert descriptions(client, f"/api/contacts/{dana}/timeline") == ["Sent the quote", "Called Dana"]


def test_deal_entries_move_when_the_main_contact_changes(client, make):
    org = make.org()
    dana = make.contact("Dana", org)
    ruth = make.contact("Ruth", org)
    deal_id = make.deal(org, main_contact_id=dana)
    make.activity(deal_id=deal_id, description="Sent the quote", occurred_at=at(2))
    client.post(f"/api/deals/{deal_id}/move", json={"stage": "qualified", "before_id": None})

    client.patch(f"/api/deals/{deal_id}", json={"main_contact_id": ruth})

    assert descriptions(client, f"/api/contacts/{dana}/timeline") == []
    assert set(descriptions(client, f"/api/contacts/{ruth}/timeline")) == {
        "Sent the quote",
        "Moved from New to Qualified",
    }


def test_an_organizations_timeline_covers_its_contacts_and_deals(client, make):
    org = make.org()
    contact = make.contact(organization_id=org)
    deal_id = make.deal(org)
    make.activity(contact_id=contact, description="On a contact", occurred_at=at(1))
    make.activity(deal_id=deal_id, description="On a deal", occurred_at=at(2))
    elsewhere = make.org()
    make.activity(contact_id=make.contact(organization_id=elsewhere), description="Elsewhere", occurred_at=at(3))
    make.activity(contact_id=make.contact(), description="No organization", occurred_at=at(4))

    assert descriptions(client, f"/api/organizations/{org}/timeline") == ["On a deal", "On a contact"]


def test_entries_are_newest_first_with_ties_broken_by_id(client, make):
    contact = make.contact()
    first = make.activity(contact_id=contact, description="Older", occurred_at=at(1))
    tie_a = make.activity(contact_id=contact, description="Tie A", occurred_at=at(5))
    tie_b = make.activity(contact_id=contact, description="Tie B", occurred_at=at(5))
    make.activity(contact_id=contact, description="Newest", occurred_at=at(6))
    entries = client.get(f"/api/contacts/{contact}/timeline").json()
    assert [e["description"] for e in entries] == ["Newest", "Tie B", "Tie A", "Older"]
    assert [e["id"] for e in entries[1:]] == [tie_b, tie_a, first]


def test_each_entry_carries_its_contact_or_deal(client, make):
    org = make.org()
    dana = make.contact("Dana Ortiz", org)
    deal_id = make.deal(org, main_contact_id=dana, name="Website redesign")
    make.activity(contact_id=dana, description="With Dana", occurred_at=at(1))
    make.activity(deal_id=deal_id, description="On the deal", occurred_at=at(2), follow_up_date=at(9).date())

    on_deal, with_dana = client.get(f"/api/organizations/{org}/timeline").json()
    assert on_deal["deal"] == {"id": deal_id, "name": "Website redesign"}
    assert on_deal["contact"] is None
    assert on_deal["follow_up_date"] == "2026-11-09"
    assert with_dana["contact"] == {"id": dana, "name": "Dana Ortiz"}
    assert with_dana["deal"] is None
