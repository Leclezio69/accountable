"""Contacts through the API (CON-1, CON-6)."""

from backend.tables import deals


def test_add_read_edit_and_delete(client, make):
    org = make.org("Brightpath Logistics")
    created = client.post(
        "/api/contacts",
        json={
            "name": "Dana Ortiz",
            "email": "dana@brightpath-logistics.example",
            "phone": "(415) 555-0142",
            "job_title": "Operations director",
            "organization_id": org,
            "status": "qualified",
        },
    )
    assert created.status_code == 201
    contact = created.json()
    assert contact["organization_name"] == "Brightpath Logistics"
    assert contact["status"] == "qualified"

    read = client.get(f"/api/contacts/{contact['id']}").json()
    assert read["phone"] == "(415) 555-0142"
    assert read["deals"] == []

    edited = client.patch(f"/api/contacts/{contact['id']}", json={"job_title": "COO", "phone": ""}).json()
    assert edited["job_title"] == "COO"
    assert edited["phone"] is None
    assert edited["email"] == "dana@brightpath-logistics.example"

    assert client.delete(f"/api/contacts/{contact['id']}").status_code == 204
    assert client.get(f"/api/contacts/{contact['id']}").status_code == 404


def test_the_status_defaults_to_lead_and_the_organization_is_optional(client):
    contact = client.post("/api/contacts", json={"name": "Hannah Cole"}).json()
    assert contact["status"] == "lead"
    assert contact["organization_id"] is None
    assert contact["organization_name"] is None


def test_the_email_format_is_checked_when_given(client):
    bad = client.post("/api/contacts", json={"name": "X", "email": "not-an-email"})
    assert bad.status_code == 422
    assert "email" in bad.json()["fields"]

    assert client.post("/api/contacts", json={"name": "X", "email": ""}).json()["email"] is None
    assert client.post("/api/contacts", json={"name": "X", "email": "x@mesa-verde.example"}).status_code == 201


def test_the_name_is_required_and_the_status_must_be_known(client):
    assert client.post("/api/contacts", json={"name": " "}).json()["fields"] == {"name": "This can't be empty"}
    response = client.post("/api/contacts", json={"name": "X", "status": "vip"})
    assert response.status_code == 422
    assert "status" in response.json()["fields"]


def test_an_unknown_organization_is_rejected(client):
    response = client.post("/api/contacts", json={"name": "X", "organization_id": 999})
    assert response.status_code == 422
    assert "organization_id" in response.json()["fields"]


def test_the_list_includes_the_organizations_name(client, make):
    org = make.org("Kestrel Media")
    make.contact("Theo Nakamura", org)
    make.contact("No Org")
    rows = {row["name"]: row for row in client.get("/api/contacts").json()}
    assert rows["Theo Nakamura"]["organization_name"] == "Kestrel Media"
    assert rows["No Org"]["organization_name"] is None


def test_the_record_includes_the_deals_where_theyre_the_main_contact(client, make):
    org = make.org()
    contact = make.contact(organization_id=org)
    make.deal(org, main_contact_id=contact, name="Theirs")
    make.deal(org, name="Not theirs")
    assert [d["name"] for d in client.get(f"/api/contacts/{contact}").json()["deals"]] == ["Theirs"]


def test_changing_organization_clears_them_as_main_contact_on_deals_elsewhere(client, make):
    first, second = make.org(), make.org()
    contact = make.contact(organization_id=first)
    at_first = make.deal(first, main_contact_id=contact)

    response = client.patch(f"/api/contacts/{contact}", json={"organization_id": second})
    assert response.status_code == 200
    assert make.row(deals, at_first).main_contact_id is None


def test_leaving_every_organization_clears_them_everywhere(client, make):
    org = make.org()
    contact = make.contact(organization_id=org)
    deal_id = make.deal(org, main_contact_id=contact)
    client.patch(f"/api/contacts/{contact}", json={"organization_id": None})
    assert make.row(deals, deal_id).main_contact_id is None


def test_an_edit_that_keeps_the_organization_keeps_their_deals(client, make):
    org = make.org()
    contact = make.contact(organization_id=org)
    deal_id = make.deal(org, main_contact_id=contact)
    client.patch(f"/api/contacts/{contact}", json={"organization_id": org, "name": "Renamed"})
    assert make.row(deals, deal_id).main_contact_id == contact
