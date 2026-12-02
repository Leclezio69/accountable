"""Contacts: the list, the record, edits and deletes. A change of organization goes through rules.py (CON-6)."""

from datetime import date, datetime
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel
from sqlalchemy import Connection, delete, func, insert, select, update

from backend import activities as activities_module
from backend import rules, settings
from backend.activities import Entry
from backend.db import connection
from backend.deals import DealOut, deal_rows
from backend.fields import OptionalEmail, OptionalText, RequiredText, sent_changes
from backend.tables import activities, contacts, deals, organizations

router = APIRouter(prefix="/api/contacts", tags=["contacts"])
Conn = Annotated[Connection, Depends(connection, scope="function")]
Today = Annotated[date, Depends(settings.today)]

Status = Literal["lead", "qualified", "customer"]

NOT_FOUND = "That contact doesn't exist. They may have been deleted."


class ContactOut(BaseModel):
    id: int
    name: str
    email: str | None
    phone: str | None
    job_title: str | None
    organization_id: int | None
    organization_name: str | None
    status: Status
    created_at: datetime
    updated_at: datetime


class ContactDetail(ContactOut):
    deals: list[DealOut]


class ContactIn(BaseModel):
    name: RequiredText
    email: OptionalEmail = None
    phone: OptionalText = None
    job_title: OptionalText = None
    organization_id: int | None = None
    status: Status = "lead"


class ContactUpdate(BaseModel):
    name: RequiredText | None = None
    email: OptionalEmail = None
    phone: OptionalText = None
    job_title: OptionalText = None
    organization_id: int | None = None
    status: Status | None = None


class ContactImpact(BaseModel):
    activities: int
    deals: int


# --- Queries ---


def contact_rows(conn: Connection, *where) -> list[dict]:
    """Contacts with their organization's name, in one query (RUN-4)."""
    query = (
        select(contacts, organizations.c.name.label("organization_name"))
        .outerjoin(organizations, contacts.c.organization_id == organizations.c.id)
        .where(*where)
        .order_by(contacts.c.name, contacts.c.id)
    )
    return [dict(row._mapping) for row in conn.execute(query)]


def _contact_or_404(conn: Connection, contact_id: int) -> dict:
    rows = contact_rows(conn, contacts.c.id == contact_id)
    if not rows:
        raise HTTPException(404, NOT_FOUND)
    return rows[0]


def _check_organization(conn: Connection, organization_id: int | None) -> None:
    if organization_id is None:
        return
    if conn.execute(select(organizations.c.id).where(organizations.c.id == organization_id)).first() is None:
        raise rules.FieldError("organization_id", "That organization no longer exists")


# --- Routes ---


@router.get("", response_model=list[ContactOut])
def list_contacts(conn: Conn):
    return contact_rows(conn)


@router.post("", status_code=201, response_model=ContactOut)
def add_contact(body: ContactIn, conn: Conn):
    _check_organization(conn, body.organization_id)
    contact_id = conn.execute(insert(contacts).values(**body.model_dump()).returning(contacts.c.id)).scalar_one()
    return _contact_or_404(conn, contact_id)


@router.get("/{contact_id}", response_model=ContactDetail)
def get_contact(contact_id: int, conn: Conn, today: Today):
    """The contact, with the deals where they're the main contact (CON-4)."""
    contact = _contact_or_404(conn, contact_id)
    return {**contact, "deals": deal_rows(conn, today, deals.c.main_contact_id == contact_id)}


@router.patch("/{contact_id}", response_model=ContactOut)
def edit_contact(contact_id: int, body: ContactUpdate, conn: Conn):
    current = _contact_or_404(conn, contact_id)
    values = sent_changes(body, nullable=frozenset({"email", "phone", "job_title", "organization_id"}))
    if "organization_id" in values:
        _check_organization(conn, values["organization_id"])
    if values:
        conn.execute(update(contacts).where(contacts.c.id == contact_id).values(**values))
    if "organization_id" in values and values["organization_id"] != current["organization_id"]:
        rules.clear_main_contact_elsewhere(conn, contact_id, values["organization_id"])
    return _contact_or_404(conn, contact_id)


@router.delete("/{contact_id}", status_code=204)
def delete_contact(contact_id: int, conn: Conn):
    """Deletes the contact. The database deletes their activities and leaves their deals with no main contact (CON-5)."""
    _contact_or_404(conn, contact_id)
    conn.execute(delete(contacts).where(contacts.c.id == contact_id))
    return Response(status_code=204)


@router.get("/{contact_id}/impact", response_model=ContactImpact)
def contact_impact(contact_id: int, conn: Conn):
    _contact_or_404(conn, contact_id)
    activity_count = conn.execute(select(func.count()).where(activities.c.contact_id == contact_id)).scalar_one()
    deal_count = conn.execute(select(func.count()).where(deals.c.main_contact_id == contact_id)).scalar_one()
    return {"activities": activity_count, "deals": deal_count}


@router.get("/{contact_id}/timeline", response_model=list[Entry])
def contact_timeline(contact_id: int, conn: Conn):
    _contact_or_404(conn, contact_id)
    return activities_module.contact_timeline(conn, contact_id)
