"""Activities: logging, editing and deleting them, and the timeline queries the other record modules call."""

from datetime import date, datetime
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import AwareDatetime, BaseModel
from sqlalchemy import Connection, Select, delete, insert, or_, select, update

from backend.db import connection
from backend.fields import RequiredText, sent_changes
from backend.rules import FieldError
from backend.tables import activities, contacts, deals, utc_now

router = APIRouter(prefix="/api/activities", tags=["activities"])
Conn = Annotated[Connection, Depends(connection, scope="function")]

AUTOMATIC_TYPES = ("stage_change", "became_customer")
LoggedType = Literal["note", "call", "email"]


class Ref(BaseModel):
    id: int
    name: str


class Entry(BaseModel):
    """One timeline entry. It carries its contact or deal, so any timeline can say where it was logged (ACT-2)."""

    id: int
    type: str
    description: str
    occurred_at: datetime
    follow_up_date: date | None
    done: bool
    automatic: bool
    contact: Ref | None
    deal: Ref | None
    created_at: datetime
    updated_at: datetime


class ActivityIn(BaseModel):
    type: LoggedType = "note"
    contact_id: int | None = None
    deal_id: int | None = None
    description: RequiredText
    occurred_at: AwareDatetime | None = None
    follow_up_date: date | None = None


class ActivityUpdate(BaseModel):
    type: LoggedType | None = None
    description: RequiredText | None = None
    occurred_at: AwareDatetime | None = None
    follow_up_date: date | None = None
    done: bool | None = None


# --- Timeline queries (spec 2.2) ---


def _entries() -> Select:
    return (
        select(activities, contacts.c.name.label("contact_name"), deals.c.name.label("deal_name"))
        .select_from(
            activities.outerjoin(contacts, activities.c.contact_id == contacts.c.id).outerjoin(
                deals, activities.c.deal_id == deals.c.id
            )
        )
        .order_by(activities.c.occurred_at.desc(), activities.c.id.desc())
    )


def _to_entry(row) -> dict:
    return {
        "id": row.id,
        "type": row.type,
        "description": row.description,
        "occurred_at": row.occurred_at,
        "follow_up_date": row.follow_up_date,
        "done": row.done,
        "automatic": row.type in AUTOMATIC_TYPES,
        "contact": {"id": row.contact_id, "name": row.contact_name} if row.contact_id is not None else None,
        "deal": {"id": row.deal_id, "name": row.deal_name} if row.deal_id is not None else None,
        "created_at": row.created_at,
        "updated_at": row.updated_at,
    }


def _run(conn: Connection, query: Select) -> list[dict]:
    return [_to_entry(row) for row in conn.execute(query)]


def deal_timeline(conn: Connection, deal_id: int) -> list[dict]:
    return _run(conn, _entries().where(activities.c.deal_id == deal_id))


def contact_timeline(conn: Connection, contact_id: int) -> list[dict]:
    """Their own entries, plus every entry on deals where they're the main contact now (Concern 3)."""
    their_deals = select(deals.c.id).where(deals.c.main_contact_id == contact_id)
    return _run(
        conn, _entries().where(or_(activities.c.contact_id == contact_id, activities.c.deal_id.in_(their_deals)))
    )


def organization_timeline(conn: Connection, organization_id: int) -> list[dict]:
    """Everything logged on its contacts and on its deals."""
    its_contacts = select(contacts.c.id).where(contacts.c.organization_id == organization_id)
    its_deals = select(deals.c.id).where(deals.c.organization_id == organization_id)
    return _run(
        conn, _entries().where(or_(activities.c.contact_id.in_(its_contacts), activities.c.deal_id.in_(its_deals)))
    )


def recent_entries(conn: Connection, limit: int) -> list[dict]:
    return _run(conn, _entries().limit(limit))


def open_follow_ups(conn: Connection) -> list[dict]:
    """Every follow-up that isn't done, soonest first."""
    query = (
        _entries()
        .where(activities.c.follow_up_date.is_not(None), activities.c.done.is_(False))
        .order_by(None)
        .order_by(activities.c.follow_up_date, activities.c.occurred_at, activities.c.id)
    )
    return _run(conn, query)


def _entry(conn: Connection, activity_id: int) -> dict:
    return _run(conn, _entries().where(activities.c.id == activity_id))[0]


# --- Routes ---


def _editable(conn: Connection, activity_id: int) -> None:
    row = conn.execute(select(activities.c.type).where(activities.c.id == activity_id)).first()
    if row is None:
        raise HTTPException(404, "That activity doesn't exist. It may have been deleted.")
    if row.type in AUTOMATIC_TYPES:
        raise HTTPException(409, "Entries Accountable writes itself can't be changed or deleted.")


@router.post("", status_code=201, response_model=Entry)
def log_activity(body: ActivityIn, conn: Conn):
    """Logs an activity on exactly one contact or deal (ACT-1)."""
    if (body.contact_id is None) == (body.deal_id is None):
        raise FieldError("contact_id", "Log the activity on either a contact or a deal")
    if body.contact_id is not None:
        if conn.execute(select(contacts.c.id).where(contacts.c.id == body.contact_id)).first() is None:
            raise FieldError("contact_id", "That contact no longer exists")
    elif conn.execute(select(deals.c.id).where(deals.c.id == body.deal_id)).first() is None:
        raise FieldError("deal_id", "That deal no longer exists")

    activity_id = conn.execute(
        insert(activities)
        .values(
            type=body.type,
            contact_id=body.contact_id,
            deal_id=body.deal_id,
            description=body.description,
            occurred_at=body.occurred_at or utc_now(),
            follow_up_date=body.follow_up_date,
            done=False,
        )
        .returning(activities.c.id)
    ).scalar_one()
    return _entry(conn, activity_id)


@router.patch("/{activity_id}", response_model=Entry)
def edit_activity(activity_id: int, body: ActivityUpdate, conn: Conn):
    """Edits an activity, including Done (ACT-3, ACT-4). Automatic entries can't be changed (STG-7)."""
    _editable(conn, activity_id)
    values = sent_changes(body, nullable=frozenset({"follow_up_date"}))
    if values:
        conn.execute(update(activities).where(activities.c.id == activity_id).values(**values))
    return _entry(conn, activity_id)


@router.delete("/{activity_id}", status_code=204)
def delete_activity(activity_id: int, conn: Conn):
    _editable(conn, activity_id)
    conn.execute(delete(activities).where(activities.c.id == activity_id))
    return Response(status_code=204)
