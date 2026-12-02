"""Every change to a deal goes through this module (spec 2.3), so dragging, the edit form, the API and the
seed can't drift apart. It also holds the expected revenue rule (DEAL-4), the late test (DEAL-3) and the
contact change in CON-6.

The functions run inside the caller's transaction and don't commit.
"""

from collections.abc import Iterable
from datetime import date, datetime
from typing import Any

from sqlalchemy import Connection, bindparam, insert, select, update

from backend.tables import activities, contacts, deals, organizations, utc_now

STAGE_NAMES = {
    "new": "New",
    "qualified": "Qualified",
    "proposal": "Proposal",
    "negotiation": "Negotiation",
    "won": "Won",
    "lost": "Lost",
}
OPEN_STAGES = ("new", "qualified", "proposal", "negotiation")
CLOSED_STAGES = ("won", "lost")
# The funnel's steps, in order. Lost isn't a stage reached (STG-6).
REACHED_ORDER = ("new", "qualified", "proposal", "negotiation", "won")

USUAL_PROBABILITY = {"new": 10, "qualified": 25, "proposal": 50, "negotiation": 75, "won": 100, "lost": 0}

# Fields an edit can change. Position and furthest stage are only set here.
EDITABLE_FIELDS = ("name", "organization_id", "main_contact_id", "stage", "value", "probability", "close_date")


class FieldError(Exception):
    """A change that breaks a rule. The API answers 422 with the message next to the field."""

    def __init__(self, field: str, message: str):
        super().__init__(message)
        self.field = field
        self.message = message


# --- Rules shared with the frontend (shared/rule-cases.json) ---


def expected_revenue_total(deals_: Iterable[tuple[int, int]]) -> int:
    """Sum of value x probability / 100 over (value, probability) pairs, rounded once, halves up (DEAL-4)."""
    total = sum(value * probability for value, probability in deals_)
    return (total + 50) // 100


def expected_revenue(value: int, probability: int) -> int:
    return expected_revenue_total([(value, probability)])


def is_late(stage: str, close_date: date, today: date) -> bool:
    """Open and past its close date (DEAL-3)."""
    return stage in OPEN_STAGES and close_date < today


def furthest_reached(current: str, stage: str) -> str:
    """The furthest stage only rises, and Lost doesn't count (STG-6)."""
    if stage not in REACHED_ORDER:
        return current
    return max(current, stage, key=REACHED_ORDER.index)


# --- Deal changes ---


def create_deal(
    conn: Connection,
    *,
    name: str,
    organization_id: int,
    stage: str,
    value: int,
    close_date: date,
    main_contact_id: int | None = None,
    probability: int | None = None,
    now: datetime | None = None,
) -> int:
    """Adds a deal at the top of its column. A deal added as Won makes its main contact a customer (STG-4)."""
    _check_organization(conn, organization_id)
    _check_main_contact(conn, main_contact_id, organization_id)
    now = now or utc_now()
    deal_id = conn.execute(
        insert(deals)
        .values(
            name=name,
            organization_id=organization_id,
            main_contact_id=main_contact_id,
            stage=stage,
            value=value,
            probability=USUAL_PROBABILITY[stage] if probability is None else probability,
            close_date=close_date,
            position=0,
            furthest_stage=furthest_reached("new", stage),
            created_at=now,
            updated_at=now,
        )
        .returning(deals.c.id)
    ).scalar_one()
    _place(conn, deal_id, stage, top=True)
    if stage == "won":
        _make_customer(conn, main_contact_id, name, now)
    return deal_id


def update_deal(
    conn: Connection, deal_id: int, changes: dict[str, Any], today: date, now: datetime | None = None
) -> None:
    """Applies an edit. Only the keys present in `changes` are changed, plus whatever a change of stage sets.

    When the stage changes, a probability or close date left out is set by STG-1 and STG-2, and one that's
    sent is used as given (spec 2.4, partial edits).
    """
    deal = _load(conn, deal_id)
    values = {key: changes[key] for key in EDITABLE_FIELDS if key in changes}

    organization_id = values.get("organization_id", deal.organization_id)
    if organization_id != deal.organization_id:
        _check_organization(conn, organization_id)
        # Changing the organization clears the main contact, unless the same edit picks a new one (DEAL-1).
        values.setdefault("main_contact_id", None)
    if "main_contact_id" in values:
        _check_main_contact(conn, values["main_contact_id"], organization_id)
    main_contact_id = values.get("main_contact_id", deal.main_contact_id)

    stage = values.get("stage", deal.stage)
    stage_changed = stage != deal.stage
    if stage_changed:
        values.update(
            _stage_values(
                deal, stage, today, probability=values.get("probability"), close_date=values.get("close_date")
            )
        )

    if values:
        conn.execute(update(deals).where(deals.c.id == deal_id).values(**values))
    if stage_changed:
        _place(conn, deal_id, stage, top=True)
        _after_stage_change(conn, deal, stage, main_contact_id, values.get("name", deal.name), now)


def move_deal(
    conn: Connection, deal_id: int, stage: str, before_id: int | None, today: date, now: datetime | None = None
) -> None:
    """A drop on the board: the deal goes into `stage`, just above `before_id`, or at the bottom when it's None (PIPE-3).

    An unknown `before_id` is rejected before anything changes.
    """
    deal = _load(conn, deal_id)
    if before_id is not None:
        found = conn.execute(
            select(deals.c.id).where(deals.c.id == before_id, deals.c.stage == stage, deals.c.id != deal_id)
        ).first()
        if found is None:
            raise FieldError("before_id", "That card isn't in this column any more. Refresh the board and try again.")

    if stage != deal.stage:
        conn.execute(update(deals).where(deals.c.id == deal_id).values(**_stage_values(deal, stage, today)))
        _place(conn, deal_id, stage, before_id=before_id)
        _after_stage_change(conn, deal, stage, deal.main_contact_id, deal.name, now)
    else:
        _place(conn, deal_id, stage, before_id=before_id)


def clear_main_contact_elsewhere(conn: Connection, contact_id: int, organization_id: int | None) -> int:
    """A contact who changes organization stops being the main contact on deals anywhere else (CON-6).

    Returns how many deals lost them.
    """
    condition = deals.c.main_contact_id == contact_id
    if organization_id is not None:
        condition = condition & (deals.c.organization_id != organization_id)
    return conn.execute(update(deals).where(condition).values(main_contact_id=None)).rowcount


# --- Helpers ---


def _load(conn: Connection, deal_id: int):
    return conn.execute(select(deals).where(deals.c.id == deal_id)).one()


def _stage_values(
    deal, stage: str, today: date, probability: int | None = None, close_date: date | None = None
) -> dict:
    """What a change of stage sets (STG-1, STG-2, STG-6). A probability or close date sent with it wins."""
    if close_date is None:
        # Moving into Won or Lost sets the close date to today. Moving back to an open stage keeps it.
        close_date = today if stage in CLOSED_STAGES else deal.close_date
    return {
        "stage": stage,
        "probability": USUAL_PROBABILITY[stage] if probability is None else probability,
        "close_date": close_date,
        "furthest_stage": furthest_reached(deal.furthest_stage, stage),
    }


def _after_stage_change(conn: Connection, deal, stage: str, main_contact_id: int | None, name: str, now) -> None:
    """The timeline entry for every change of stage (STG-3), and a new customer when the deal is won (STG-4)."""
    now = now or utc_now()
    conn.execute(
        insert(activities).values(
            type="stage_change",
            deal_id=deal.id,
            description=f"Moved from {STAGE_NAMES[deal.stage]} to {STAGE_NAMES[stage]}",
            occurred_at=now,
            created_at=now,
            updated_at=now,
        )
    )
    if stage == "won":
        _make_customer(conn, main_contact_id, name, now)


def _make_customer(conn: Connection, contact_id: int | None, deal_name: str, now: datetime) -> None:
    if contact_id is None:
        return
    status = conn.execute(select(contacts.c.status).where(contacts.c.id == contact_id)).scalar_one()
    if status == "customer":
        return
    conn.execute(update(contacts).where(contacts.c.id == contact_id).values(status="customer", updated_at=now))
    conn.execute(
        insert(activities).values(
            type="became_customer",
            contact_id=contact_id,
            description=f"Became a customer when {deal_name} was won",
            occurred_at=now,
            created_at=now,
            updated_at=now,
        )
    )


def _place(conn: Connection, deal_id: int, stage: str, *, before_id: int | None = None, top: bool = False) -> None:
    """Puts the deal in its column (at the top, above `before_id`, or at the bottom) and numbers the column from 0."""
    rows = conn.execute(
        select(deals.c.id, deals.c.position)
        .where(deals.c.stage == stage, deals.c.id != deal_id)
        .order_by(deals.c.position, deals.c.id)
    ).all()
    order = [row.id for row in rows]
    if top:
        index = 0
    elif before_id is None:
        index = len(order)
    else:
        index = order.index(before_id)
    order.insert(index, deal_id)

    current = {row.id: row.position for row in rows}
    changed = [
        {"target_id": id_, "new_position": position}
        for position, id_ in enumerate(order)
        if id_ == deal_id or current.get(id_) != position
    ]
    # Renumbering isn't an edit, so updated_at stays as it was.
    conn.execute(
        update(deals)
        .where(deals.c.id == bindparam("target_id"))
        .values(position=bindparam("new_position"), updated_at=deals.c.updated_at),
        changed,
    )


def _check_organization(conn: Connection, organization_id: int) -> None:
    found = conn.execute(select(organizations.c.id).where(organizations.c.id == organization_id)).first()
    if found is None:
        raise FieldError("organization_id", "Choose an organization")


def _check_main_contact(conn: Connection, main_contact_id: int | None, organization_id: int) -> None:
    """A deal's main contact must work at the deal's organization."""
    if main_contact_id is None:
        return
    row = conn.execute(select(contacts.c.organization_id).where(contacts.c.id == main_contact_id)).first()
    if row is None:
        raise FieldError("main_contact_id", "That contact no longer exists")
    if row.organization_id != organization_id:
        raise FieldError("main_contact_id", "Choose someone who works at this deal's organization")
