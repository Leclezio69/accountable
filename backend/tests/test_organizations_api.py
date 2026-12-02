"""Organizations through the API (ORG-1 to ORG-5, UI-5)."""

from datetime import timedelta

from backend.tests.conftest import TODAY


def test_add_read_edit_and_delete(client):
    created = client.post(
        "/api/organizations",
        json={"name": "Brightpath Logistics", "industry": "Logistics", "notes": "Met at the trade show"},
    )
    assert created.status_code == 201
    org = created.json()
    assert org["name"] == "Brightpath Logistics"
    assert org["industry"] == "Logistics"

    read = client.get(f"/api/organizations/{org['id']}")
    assert read.status_code == 200
    assert read.json()["notes"] == "Met at the trade show"
    assert read.json()["contacts"] == [] and read.json()["deals"] == []

    edited = client.patch(f"/api/organizations/{org['id']}", json={"industry": "Freight", "notes": None})
    assert edited.status_code == 200
    assert edited.json()["industry"] == "Freight"
    assert edited.json()["notes"] is None
    assert edited.json()["name"] == "Brightpath Logistics"

    assert client.delete(f"/api/organizations/{org['id']}").status_code == 204
    assert client.get(f"/api/organizations/{org['id']}").status_code == 404


def test_the_name_is_required_and_at_most_200_characters(client):
    for name in ["", "   "]:
        response = client.post("/api/organizations", json={"name": name})
        assert response.status_code == 422
        assert response.json()["fields"] == {"name": "This can't be empty"}

    missing = client.post("/api/organizations", json={"industry": "Retail"})
    assert missing.status_code == 422
    assert "name" in missing.json()["fields"]

    too_long = client.post("/api/organizations", json={"name": "x" * 201})
    assert too_long.status_code == 422
    assert too_long.json()["fields"] == {"name": "Use 200 characters or fewer"}
    assert isinstance(too_long.json()["message"], str)

    assert client.post("/api/organizations", json={"name": "x" * 200}).status_code == 201


def test_an_edit_cant_empty_the_name(client):
    org = client.post("/api/organizations", json={"name": "Kestrel Media"}).json()
    for name in ["", None]:
        response = client.patch(f"/api/organizations/{org['id']}", json={"name": name})
        assert response.status_code == 422
        assert "name" in response.json()["fields"]
    assert client.get(f"/api/organizations/{org['id']}").json()["name"] == "Kestrel Media"


def test_https_is_added_to_a_website_that_lacks_it(client):
    def website(value):
        return client.post("/api/organizations", json={"name": "Site", "website": value}).json()["website"]

    assert website("brightpath-logistics.example") == "https://brightpath-logistics.example"
    assert website("https://kestrel.example") == "https://kestrel.example"
    assert website("http://old-site.example") == "http://old-site.example"
    assert website("") is None

    org = client.post("/api/organizations", json={"name": "Later"}).json()
    edited = client.patch(f"/api/organizations/{org['id']}", json={"website": "later.example"}).json()
    assert edited["website"] == "https://later.example"


def test_the_list_counts_contacts_open_deals_and_open_value(client, make):
    busy = make.org("Busy")
    make.org("Quiet")
    for _ in range(3):
        make.contact(organization_id=busy)
    make.deal(busy, stage="new", value=10_000)
    make.deal(busy, stage="negotiation", value=25_500)
    make.deal(busy, stage="won", value=90_000)
    make.deal(busy, stage="lost", value=5_000)

    rows = {row["name"]: row for row in client.get("/api/organizations").json()}
    assert (rows["Busy"]["contact_count"], rows["Busy"]["open_deal_count"], rows["Busy"]["open_value"]) == (
        3,
        2,
        35_500,
    )
    assert (rows["Quiet"]["contact_count"], rows["Quiet"]["open_deal_count"], rows["Quiet"]["open_value"]) == (0, 0, 0)


def test_the_record_shows_its_contacts_and_deals(client, make):
    org = make.org("Larkspur Financial")
    owen = make.contact("Owen Fitzgerald", org)
    make.contact("Somebody Else", make.org())
    make.deal(
        org,
        stage="proposal",
        value=118_000,
        main_contact_id=owen,
        name="Claims workflow automation",
        close_date=TODAY - timedelta(days=4),
    )

    body = client.get(f"/api/organizations/{org}").json()
    assert [c["name"] for c in body["contacts"]] == ["Owen Fitzgerald"]
    [deal] = body["deals"]
    assert (deal["name"], deal["stage"], deal["value"], deal["main_contact_name"]) == (
        "Claims workflow automation",
        "proposal",
        118_000,
        "Owen Fitzgerald",
    )
    assert deal["close_date"] == (TODAY - timedelta(days=4)).isoformat()
    assert deal["late"] is True


def test_a_missing_record_returns_404_with_a_message(client):
    for path in [
        "/api/organizations/999",
        "/api/organizations/999/impact",
        "/api/organizations/999/timeline",
    ]:
        response = client.get(path)
        assert response.status_code == 404
        assert "doesn't exist" in response.json()["message"]
    assert client.patch("/api/organizations/999", json={"name": "X"}).status_code == 404
    assert client.delete("/api/organizations/999").status_code == 404
