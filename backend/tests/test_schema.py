from sqlalchemy import inspect, text


def test_a_new_database_gets_the_schema_with_foreign_keys_on(engine):
    assert set(inspect(engine).get_table_names()) == {"organizations", "contacts", "deals", "activities"}
    with engine.connect() as conn:
        assert conn.execute(text("PRAGMA foreign_keys")).scalar() == 1
