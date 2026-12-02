"""Organizations: the list with its counts, the record page, edits, deletes and the impact counts."""

import re
from datetime import date, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import AfterValidator, BaseModel, StringConstraints
from sqlalchemy import Connection, delete, func, insert, or_, select, update

from backend import activities as activities_module
from backend import rules, settings
from backend.activities import Entry
from backend.contacts import ContactOut, contact_rows
from backend.db import connection
from backend.deals import DealOut, deal_rows
from backend.fields import OptionalText, sent_changes
from backend.tables import activities, contacts, deals, organizations

router = APIRouter(prefix="/api/organizations", tags=["organizations"])
Conn = Annotated[Connection, Depends(connection, scope="function")]
Today = Annotated[date, Depends(settings.today)]

NOT_FOUND = "That organization doesn't exist. It may have been deleted."
HAS_SCHEME = re.compile(r"^[a-z][a-z0-9+.-]*://", re.IGNORECASE)


def _with_scheme(website: str | None) -> str | None:
    """Adds https:// to a website that lacks it."""
    if website and not HAS_SCHEME.match(website):
        return f"https://{website}"
    return website


Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
Website = Annotated[OptionalText, AfterValidator(_with_scheme)]


class OrganizationOut(BaseModel):
    id: int
    name: str
    website: str | None
    industry: str | None
    notes: str | None
    contact_count: int
    open_deal_count: int
    open_value: int
    created_at: datetime
    updated_at: datetime


class OrganizationDetail(OrganizationOut):
    contacts: list[ContactOut]
    deals: list[DealOut]


class OrganizationIn(BaseModel):
    name: Name
    website: Website = None
    industry: OptionalText = None
    notes: OptionalText = None


class OrganizationUpdate(BaseModel):
    name: Name | None = None
    website: Website = None
    industry: OptionalText = None
    notes: OptionalText = None


class OrganizationImpact(BaseModel):
    contacts: int
    deals: int
    activities: int


# --- Queries ---


def organization_rows(conn: Connection, *where) -> list[dict]:
    """Organizations with their contact count, open deal count and open value, in one query (RUN-4)."""
    contact_counts = (
        select(contacts.c.organization_id, func.count().label("contact_count"))
        .group_by(contacts.c.organization_id)
        .subquery()
    )
    open_deals = (
        select(
            deals.c.organization_id,
            func.count().label("open_deal_count"),
            func.sum(deals.c.value).label("open_value"),
        )
        .where(deals.c.stage.in_(rules.OPEN_STAGES))
        .group_by(deals.c.organization_id)
        .subquery()
    )
    query = (
        select(
            organizations,
            func.coalesce(contact_counts.c.contact_count, 0).label("contact_count"),
            func.coalesce(open_deals.c.open_deal_count, 0).label("open_deal_count"),
            func.coalesce(open_deals.c.open_value, 0).label("open_value"),
        )
        .outerjoin(contact_counts, contact_counts.c.organization_id == organizations.c.id)
        .outerjoin(open_deals, open_deals.c.organization_id == organizations.c.id)
        .where(*where)
        .order_by(organizations.c.name, organizations.c.id)
    )
    return [dict(row._mapping) for row in conn.execute(query)]


def _organization_or_404(conn: Connection, organization_id: int) -> dict:
    rows = organization_rows(conn, organizations.c.id == organization_id)
    if not rows:
        raise HTTPException(404, NOT_FOUND)
    return rows[0]


# --- Routes ---


@router.get("", response_model=list[OrganizationOut])
def list_organizations(conn: Conn):
    return organization_rows(conn)


@router.post("", status_code=201, response_model=OrganizationOut)
def add_organization(body: OrganizationIn, conn: Conn):
    organization_id = conn.execute(
        insert(organizations).values(**body.model_dump()).returning(organizations.c.id)
    ).scalar_one()
    return _organization_or_404(conn, organization_id)


@router.get("/{organization_id}", response_model=OrganizationDetail)
def get_organization(organization_id: int, conn: Conn, today: Today):
    """The organization, with its contacts and its deals (ORG-3)."""
    organization = _organization_or_404(conn, organization_id)
    return {
        **organization,
        "contacts": contact_rows(conn, contacts.c.organization_id == organization_id),
        "deals": deal_rows(conn, today, deals.c.organization_id == organization_id),
    }


@router.patch("/{organization_id}", response_model=OrganizationOut)
def edit_organization(organization_id: int, body: OrganizationUpdate, conn: Conn):
    _organization_or_404(conn, organization_id)
    values = sent_changes(body, nullable=frozenset({"website", "industry", "notes"}))
    if values:
        conn.execute(update(organizations).where(organizations.c.id == organization_id).values(**values))
    return _organization_or_404(conn, organization_id)


@router.delete("/{organization_id}", status_code=204)
def delete_organization(organization_id: int, conn: Conn):
    """Deletes the organization. The database deletes its contacts, its deals and all their activities (ORG-5)."""
    _organization_or_404(conn, organization_id)
    conn.execute(delete(organizations).where(organizations.c.id == organization_id))
    return Response(status_code=204)


@router.get("/{organization_id}/impact", response_model=OrganizationImpact)
def organization_impact(organization_id: int, conn: Conn):
    _organization_or_404(conn, organization_id)
    its_contacts = select(contacts.c.id).where(contacts.c.organization_id == organization_id)
    its_deals = select(deals.c.id).where(deals.c.organization_id == organization_id)
    contact_count = conn.execute(select(func.count()).where(contacts.c.organization_id == organization_id))
    deal_count = conn.execute(select(func.count()).where(deals.c.organization_id == organization_id))
    activity_count = conn.execute(
        select(func.count()).where(or_(activities.c.contact_id.in_(its_contacts), activities.c.deal_id.in_(its_deals)))
    )
    return {
        "contacts": contact_count.scalar_one(),
        "deals": deal_count.scalar_one(),
        "activities": activity_count.scalar_one(),
    }


@router.get("/{organization_id}/timeline", response_model=list[Entry])
def organization_timeline(organization_id: int, conn: Conn):
    _organization_or_404(conn, organization_id)
    return activities_module.organization_timeline(conn, organization_id)
