"""What each delete removes, and that the impact counts match it (TBL-5, ORG-5, CON-5, DEAL-7)."""

from sqlalchemy import func, select

from backend.tables import activities, contacts, deals, organizations


def count(engine, table, *where):
    with engine.connect() as conn:
        return conn.execute(select(func.count()).select_from(table).where(*where)).scalar_one()


def totals(engine):
    return {table.name: count(engine, table) for table in (organizations, contacts, deals, activities)}


def build_organization(make):
    """An organization with 2 contacts, 3 deals and activities on both, plus a bystander organization."""
    org = make.org("Ironbridge Manufacturing")
    ruth = make.contact("Ruth Adeyemi", org)
    sam = make.contact("Sam Okafor", org)
    deal_ids = [make.deal(org, main_contact_id=ruth) for _ in range(2)] + [make.deal(org)]
    for _ in range(2):
        make.activity(contact_id=ruth)
    make.activity(contact_id=sam)
    for deal_id in deal_ids:
        make.activity(deal_id=deal_id)
    make.activity(deal_id=deal_ids[0])

    other = make.org("Bystander")
    other_contact = make.contact(organization_id=other)
    other_deal = make.deal(other, main_contact_id=other_contact)
    make.activity(contact_id=other_contact)
    make.activity(deal_id=other_deal)
    return org, ruth, deal_ids


def test_deleting_an_organization_removes_its_contacts_deals_and_their_activities(client, engine, make):
    org, _, _ = build_organization(make)
    before = totals(engine)

    impact = client.get(f"/api/organizations/{org}/impact").json()
    assert impact == {"contacts": 2, "deals": 3, "activities": 7}

    assert client.delete(f"/api/organizations/{org}").status_code == 204
    after = totals(engine)
    assert before["organizations"] - after["organizations"] == 1
    assert before["contacts"] - after["contacts"] == impact["contacts"]
    assert before["deals"] - after["deals"] == impact["deals"]
    assert before["activities"] - after["activities"] == impact["activities"]


def test_deleting_a_contact_removes_their_activities_and_their_deals_lose_them(client, engine, make):
    org, ruth, deal_ids = build_organization(make)
    before = totals(engine)

    impact = client.get(f"/api/contacts/{ruth}/impact").json()
    assert impact == {"activities": 2, "deals": 2}

    assert client.delete(f"/api/contacts/{ruth}").status_code == 204
    after = totals(engine)
    assert before["activities"] - after["activities"] == impact["activities"]
    assert after["deals"] == before["deals"]
    assert count(engine, deals, deals.c.organization_id == org, deals.c.main_contact_id.is_(None)) == 3
    # Their deals keep their own activities.
    assert count(engine, activities, activities.c.deal_id.in_(deal_ids)) == 4


def test_deleting_a_deal_removes_its_activities(client, engine, make):
    _, ruth, deal_ids = build_organization(make)
    before = totals(engine)

    impact = client.get(f"/api/deals/{deal_ids[0]}/impact").json()
    assert impact == {"activities": 2}

    assert client.delete(f"/api/deals/{deal_ids[0]}").status_code == 204
    after = totals(engine)
    assert before["activities"] - after["activities"] == impact["activities"]
    assert before["deals"] - after["deals"] == 1
    assert after["contacts"] == before["contacts"]
    assert count(engine, activities, activities.c.contact_id == ruth) == 2


def test_automatic_entries_go_with_their_deal_and_contact(client, engine, make):
    org = make.org()
    contact = make.contact(organization_id=org)
    deal_id = make.deal(org, stage="negotiation", main_contact_id=contact)
    client.post(f"/api/deals/{deal_id}/move", json={"stage": "won", "before_id": None})

    assert client.get(f"/api/deals/{deal_id}/impact").json() == {"activities": 1}
    client.delete(f"/api/deals/{deal_id}")
    assert client.get(f"/api/contacts/{contact}/impact").json() == {"activities": 1, "deals": 0}
    client.delete(f"/api/contacts/{contact}")
    assert count(engine, activities) == 0
