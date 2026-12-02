"""The rules module, called directly (STG-1 to STG-7, PIPE-3, PIPE-5, DEAL-3, DEAL-4, Concern 8)."""

from datetime import date, timedelta

import pytest
from sqlalchemy import select

from backend import rules
from backend.tables import contacts, deals
from backend.tests.conftest import RULE_CASES, TODAY

LAST_MONTH = TODAY - timedelta(days=30)
NEXT_MONTH = TODAY + timedelta(days=30)


def update(engine, deal_id, **changes):
    with engine.begin() as conn:
        rules.update_deal(conn, deal_id, changes, TODAY)


def move(engine, deal_id, stage, before_id=None):
    with engine.begin() as conn:
        rules.move_deal(conn, deal_id, stage, before_id, TODAY)


# --- STG-1: probability ---


def test_a_new_deal_takes_its_stages_usual_probability(make):
    for stage, usual in RULE_CASES["usual_probability"].items():
        assert make.row(deals, make.deal(stage=stage)).probability == usual


def test_the_usual_probabilities_match_the_shared_cases():
    assert rules.USUAL_PROBABILITY == RULE_CASES["usual_probability"]


@pytest.mark.parametrize("how", ["edit", "move"])
def test_changing_stage_sets_the_usual_probability(engine, make, how):
    deal_id = make.deal(stage="new", probability=40)
    if how == "edit":
        update(engine, deal_id, stage="negotiation")
    else:
        move(engine, deal_id, "negotiation")
    assert make.row(deals, deal_id).probability == 75


def test_a_probability_sent_with_the_stage_is_used_instead(engine, make):
    deal_id = make.deal(stage="new")
    update(engine, deal_id, stage="proposal", probability=35)
    assert make.row(deals, deal_id).probability == 35


def test_a_probability_set_by_hand_stays_through_edits_that_keep_the_stage(engine, make):
    deal_id = make.deal(stage="qualified")
    update(engine, deal_id, probability=30)
    update(engine, deal_id, name="Renamed", value=20_000)
    update(engine, deal_id, stage="qualified")
    assert make.row(deals, deal_id).probability == 30
    update(engine, deal_id, stage="proposal")
    assert make.row(deals, deal_id).probability == 50


# --- STG-2: close date ---


@pytest.mark.parametrize("stage", ["won", "lost"])
def test_moving_into_won_or_lost_sets_the_close_date_to_today(engine, make, stage):
    deal_id = make.deal(stage="proposal", close_date=NEXT_MONTH)
    move(engine, deal_id, stage)
    assert make.row(deals, deal_id).close_date == TODAY


def test_won_to_lost_sets_the_close_date_to_today_again(engine, make):
    deal_id = make.deal(stage="won", close_date=LAST_MONTH)
    update(engine, deal_id, stage="lost")
    assert make.row(deals, deal_id).close_date == TODAY


def test_a_close_date_sent_with_the_stage_is_used_instead(engine, make):
    deal_id = make.deal(stage="negotiation")
    update(engine, deal_id, stage="won", close_date=date(2026, 11, 2))
    assert make.row(deals, deal_id).close_date == date(2026, 11, 2)


def test_moving_back_to_an_open_stage_keeps_the_close_date(engine, make):
    deal_id = make.deal(stage="negotiation")
    move(engine, deal_id, "lost")
    move(engine, deal_id, "proposal")
    assert make.row(deals, deal_id).close_date == TODAY


def test_moving_between_open_stages_keeps_the_close_date(engine, make):
    deal_id = make.deal(stage="new", close_date=NEXT_MONTH)
    move(engine, deal_id, "qualified")
    assert make.row(deals, deal_id).close_date == NEXT_MONTH


# --- STG-3: stage-change entries ---


def test_each_change_of_stage_writes_one_entry(engine, make):
    deal_id = make.deal(stage="proposal")
    update(engine, deal_id, stage="negotiation")
    move(engine, deal_id, "won")
    entries = make.entries(deal_id=deal_id)
    assert [(e.type, e.description) for e in entries] == [
        ("stage_change", "Moved from Proposal to Negotiation"),
        ("stage_change", "Moved from Negotiation to Won"),
    ]
    assert all(e.follow_up_date is None for e in entries)


def test_a_save_that_keeps_the_stage_writes_no_entry(engine, make):
    deal_id = make.deal(stage="proposal")
    update(engine, deal_id, stage="proposal", value=99_000)
    update(engine, deal_id, name="New name")
    move(engine, deal_id, "proposal")
    assert make.entries(deal_id=deal_id) == []


def test_adding_a_deal_writes_no_stage_entry(make):
    deal_id = make.deal(stage="negotiation")
    assert make.entries(deal_id=deal_id) == []


# --- STG-4: winning makes a customer ---


def test_winning_a_deal_makes_its_main_contact_a_customer(engine, make):
    org = make.org()
    contact = make.contact("Dana Ortiz", org, status="qualified")
    deal_id = make.deal(org, stage="negotiation", main_contact_id=contact, name="Fleet telematics")
    move(engine, deal_id, "won")
    assert make.row(contacts, contact).status == "customer"
    assert [(e.type, e.description) for e in make.entries(contact_id=contact)] == [
        ("became_customer", "Became a customer when Fleet telematics was won"),
    ]


def test_a_deal_added_as_won_makes_its_main_contact_a_customer(make):
    org = make.org()
    contact = make.contact(organization_id=org, status="lead")
    make.deal(org, stage="won", main_contact_id=contact, name="Signed on day one")
    assert make.row(contacts, contact).status == "customer"
    assert len(make.entries(contact_id=contact, type="became_customer")) == 1


def test_winning_from_the_edit_form_makes_a_customer_too(engine, make):
    org = make.org()
    contact = make.contact(organization_id=org)
    deal_id = make.deal(org, stage="proposal", main_contact_id=contact)
    update(engine, deal_id, stage="won")
    assert make.row(contacts, contact).status == "customer"


def test_a_customer_isnt_made_a_customer_twice(engine, make):
    org = make.org()
    contact = make.contact(organization_id=org, status="customer")
    first = make.deal(org, stage="proposal", main_contact_id=contact)
    second = make.deal(org, stage="proposal", main_contact_id=contact)
    move(engine, first, "won")
    move(engine, second, "won")
    move(engine, second, "negotiation")
    move(engine, second, "won")
    assert make.entries(contact_id=contact) == []


def test_winning_a_deal_with_no_main_contact_changes_no_contact(engine, make):
    org = make.org()
    bystander = make.contact(organization_id=org, status="lead")
    deal_id = make.deal(org, stage="negotiation")
    move(engine, deal_id, "won")
    assert make.row(contacts, bystander).status == "lead"
    assert make.entries(type="became_customer") == []


# --- STG-5 and Concern 8: reopening a won deal ---


def test_reopening_a_won_deal(engine, make):
    org = make.org()
    contact = make.contact(organization_id=org)
    deal_id = make.deal(org, stage="negotiation", main_contact_id=contact, close_date=NEXT_MONTH)
    with engine.begin() as conn:
        rules.move_deal(conn, deal_id, "won", None, LAST_MONTH)

    move(engine, deal_id, "proposal")

    deal = make.row(deals, deal_id)
    assert make.row(contacts, contact).status == "customer"
    assert deal.probability == 50
    assert deal.close_date == LAST_MONTH
    assert rules.is_late(deal.stage, deal.close_date, TODAY)


# --- STG-6: furthest stage ---


def test_the_furthest_stage_only_rises_and_lost_doesnt_count(engine, make):
    deal_id = make.deal(stage="new")
    assert make.row(deals, deal_id).furthest_stage == "new"
    move(engine, deal_id, "proposal")
    assert make.row(deals, deal_id).furthest_stage == "proposal"
    move(engine, deal_id, "qualified")
    assert make.row(deals, deal_id).furthest_stage == "proposal"
    move(engine, deal_id, "lost")
    assert make.row(deals, deal_id).furthest_stage == "proposal"
    move(engine, deal_id, "won")
    assert make.row(deals, deal_id).furthest_stage == "won"
    move(engine, deal_id, "new")
    assert make.row(deals, deal_id).furthest_stage == "won"


def test_a_deal_added_as_lost_has_reached_new(make):
    assert make.row(deals, make.deal(stage="lost")).furthest_stage == "new"


def test_a_deal_added_part_way_has_reached_its_stage(make):
    assert make.row(deals, make.deal(stage="negotiation")).furthest_stage == "negotiation"


# --- PIPE-3 and PIPE-5: ordering ---


def column_of(make, stage, count):
    """Adds `count` deals to a column and returns their ids top first."""
    org = make.org()
    for _ in range(count):
        make.deal(org, stage=stage)
    return make.column(stage)


def positions(make, stage):
    with make.engine.connect() as conn:
        return list(
            conn.execute(select(deals.c.position).where(deals.c.stage == stage).order_by(deals.c.position)).scalars()
        )


def test_a_new_deal_goes_to_the_top_of_its_column(make):
    org = make.org()
    first = make.deal(org, stage="qualified")
    second = make.deal(org, stage="qualified")
    third = make.deal(org, stage="qualified")
    assert make.column("qualified") == [third, second, first]


def test_a_deal_moved_to_a_new_stage_outside_the_board_goes_to_the_top(engine, make):
    column = column_of(make, "proposal", 3)
    deal_id = make.deal(stage="new")
    update(engine, deal_id, stage="proposal")
    assert make.column("proposal") == [deal_id, *column]


def test_before_id_puts_the_deal_above_that_card(engine, make):
    a, b, c = column_of(make, "proposal", 3)
    deal_id = make.deal(stage="new")
    move(engine, deal_id, "proposal", before_id=c)
    assert make.column("proposal") == [a, b, deal_id, c]


def test_no_before_id_puts_the_deal_at_the_bottom(engine, make):
    a, b = column_of(make, "negotiation", 2)
    deal_id = make.deal(stage="proposal")
    move(engine, deal_id, "negotiation", before_id=None)
    assert make.column("negotiation") == [a, b, deal_id]


def test_the_column_is_numbered_again_from_zero(engine, make):
    a, b, c = column_of(make, "qualified", 3)
    move(engine, c, "qualified", before_id=a)
    assert positions(make, "qualified") == [0, 1, 2]
    assert make.column("qualified") == [c, a, b]


def test_moving_within_a_column_works_up_and_down(engine, make):
    a, b, c, d = column_of(make, "new", 4)
    move(engine, d, "new", before_id=b)
    assert make.column("new") == [a, d, b, c]
    move(engine, a, "new", before_id=c)
    assert make.column("new") == [d, b, a, c]
    move(engine, d, "new", before_id=None)
    assert make.column("new") == [b, a, c, d]


def test_the_column_left_behind_keeps_its_order(engine, make):
    a, b, c = column_of(make, "new", 3)
    move(engine, b, "qualified")
    assert make.column("new") == [a, c]


@pytest.mark.parametrize("before", ["missing", "other column", "itself"])
def test_an_unknown_before_id_is_rejected_and_changes_nothing(engine, make, before):
    a, b = column_of(make, "proposal", 2)
    deal_id = make.deal(stage="new", probability=12)
    other = make.deal(stage="won")
    before_id = {"missing": 9999, "other column": other, "itself": deal_id}[before]
    before_state = make.row(deals, deal_id)

    with pytest.raises(rules.FieldError) as error:
        move(engine, deal_id, "proposal", before_id=before_id)

    assert error.value.field == "before_id"
    assert make.row(deals, deal_id) == before_state
    assert make.column("proposal") == [a, b]
    assert make.entries(deal_id=deal_id) == []


# --- The main contact rule and CON-6 ---


def test_a_main_contact_from_another_organization_is_rejected(make):
    org = make.org()
    elsewhere = make.contact(organization_id=make.org())
    with pytest.raises(rules.FieldError) as error:
        make.deal(org, main_contact_id=elsewhere)
    assert error.value.field == "main_contact_id"


def test_changing_a_deals_organization_clears_its_main_contact(engine, make):
    org = make.org()
    contact = make.contact(organization_id=org)
    deal_id = make.deal(org, main_contact_id=contact)
    update(engine, deal_id, organization_id=make.org())
    assert make.row(deals, deal_id).main_contact_id is None


def test_a_contact_who_changes_organization_stops_being_main_contact_elsewhere(engine, make):
    first, second = make.org(), make.org()
    contact = make.contact(organization_id=first)
    at_first = make.deal(first, main_contact_id=contact)
    with engine.begin() as conn:
        conn.execute(contacts.update().where(contacts.c.id == contact).values(organization_id=second))
        cleared = rules.clear_main_contact_elsewhere(conn, contact, second)
    assert cleared == 1
    assert make.row(deals, at_first).main_contact_id is None


def test_a_contact_who_leaves_every_organization_stops_being_main_contact(engine, make):
    org = make.org()
    contact = make.contact(organization_id=org)
    deal_ids = [make.deal(org, main_contact_id=contact) for _ in range(2)]
    with engine.begin() as conn:
        assert rules.clear_main_contact_elsewhere(conn, contact, None) == 2
    assert all(make.row(deals, d).main_contact_id is None for d in deal_ids)


# --- DEAL-3 and DEAL-4, from the shared cases ---


@pytest.mark.parametrize("case", RULE_CASES["expected_revenue_total"], ids=lambda c: c["case"])
def test_expected_revenue_total(case):
    pairs = [(d["value"], d["probability"]) for d in case["deals"]]
    assert rules.expected_revenue_total(pairs) == case["total"]


@pytest.mark.parametrize("case", RULE_CASES["late"], ids=lambda c: c["case"])
def test_late(case):
    late = rules.is_late(case["stage"], date.fromisoformat(case["close_date"]), date.fromisoformat(case["today"]))
    assert late is case["late"]
