"""Start-up: a new database gets the sample data, and an existing one is left alone (DATA-1, UI-3)."""

from fastapi.testclient import TestClient
from sqlalchemy import func, select

from backend.db import create_schema, make_engine
from backend.main import create_app
from backend.tables import organizations


def count_organizations(engine) -> int:
    with engine.connect() as conn:
        return conn.execute(select(func.count()).select_from(organizations)).scalar_one()


def test_a_missing_database_is_created_and_filled_with_the_sample_data(tmp_path):
    path = tmp_path / "nested" / "new.db"
    app = create_app(path)
    assert path.exists()
    assert count_organizations(app.state.engine) == 15
    with TestClient(app) as client:
        assert len(client.get("/api/deals").json()) == 40
    app.state.engine.dispose()


def test_an_existing_database_is_left_alone(tmp_path):
    path = tmp_path / "existing.db"
    engine = make_engine(path)
    create_schema(engine)
    with engine.begin() as conn:
        conn.execute(organizations.insert().values(name="Only one"))
    engine.dispose()

    app = create_app(path)
    with TestClient(app) as client:
        assert [o["name"] for o in client.get("/api/organizations").json()] == ["Only one"]
    app.state.engine.dispose()


def test_changes_are_still_there_after_the_app_is_created_again(tmp_path):
    path = tmp_path / "kept.db"
    first = create_app(path)
    with TestClient(first) as client:
        org = client.post("/api/organizations", json={"name": "Saved before a restart"}).json()
        client.patch(f"/api/organizations/{org['id']}", json={"industry": "Retail"})
        deleted = client.get("/api/organizations").json()[0]
        client.delete(f"/api/organizations/{deleted['id']}")
    first.state.engine.dispose()

    second = create_app(path)
    with TestClient(second) as client:
        rows = {o["name"]: o for o in client.get("/api/organizations").json()}
        assert rows["Saved before a restart"]["industry"] == "Retail"
        assert deleted["name"] not in rows
        assert len(rows) == 15
    second.state.engine.dispose()


def test_accountable_db_chooses_the_file(tmp_path, monkeypatch):
    path = tmp_path / "from-env.db"
    monkeypatch.setenv("ACCOUNTABLE_DB", str(path))
    app = create_app()
    assert path.exists()
    assert count_organizations(app.state.engine) == 15
    app.state.engine.dispose()
