"""Deals: the list, the record, edits and moves. Every change goes through rules.py."""

from datetime import date, datetime
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field
from sqlalchemy import Connection, delete, func, select

from backend import activities as activities_module
from backend import rules, settings
from backend.activities import Entry
from backend.db import connection
from backend.fields import RequiredText, sent_changes
from backend.tables import activities, contacts, deals, organizations

router = APIRouter(prefix="/api/deals", tags=["deals"])
Conn = Annotated[Connection, Depends(connection, scope="function")]
Today = Annotated[date, Depends(settings.today)]

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
Value = Annotated[int, Field(ge=0)]
Probability = Annotated[int, Field(ge=0, le=100)]

NOT_FOUND = "That deal doesn't exist. It may have been deleted."


class DealOut(BaseModel):
    id: int
    name: str
    organization_id: int
    organization_name: str
    main_contact_id: int | None
    main_contact_name: str | None
    stage: Stage
    value: int
    probability: int
    expected_revenue: int
    close_date: date
    late: bool
    position: int
    furthest_stage: str
    created_at: datetime
    updated_at: datetime


class DealIn(BaseModel):
    name: RequiredText
    organization_id: int
    main_contact_id: int | None = None
    stage: Stage = "new"
    value: Value
    probability: Probability | None = None
    close_date: date


class DealUpdate(BaseModel):
    name: RequiredText | None = None
    organization_id: int | None = None
    main_contact_id: int | None = None
    stage: Stage | None = None
    value: Value | None = None
    probability: Probability | None = None
    close_date: date | None = None


class Move(BaseModel):
    stage: Stage
    before_id: int | None


class DealImpact(BaseModel):
    activities: int


# --- Queries ---


def deal_rows(conn: Connection, today: date, *where) -> list[dict]:
    """Deals with their organization and main contact names, in one query (RUN-4)."""
    query = (
        select(
            deals,
            organizations.c.name.label("organization_name"),
            contacts.c.name.label("main_contact_name"),
        )
        .join(organizations, deals.c.organization_id == organizations.c.id)
        .outerjoin(contacts, deals.c.main_contact_id == contacts.c.id)
        .where(*where)
        .order_by(deals.c.name, deals.c.id)
    )
    return [
        {
            **row._mapping,
            "expected_revenue": rules.expected_revenue(row.value, row.probability),
            "late": rules.is_late(row.stage, row.close_date, today),
        }
        for row in conn.execute(query)
    ]


def _deal_or_404(conn: Connection, deal_id: int, today: date) -> dict:
    rows = deal_rows(conn, today, deals.c.id == deal_id)
    if not rows:
        raise HTTPException(404, NOT_FOUND)
    return rows[0]


# --- Routes ---


@router.get("", response_model=list[DealOut])
def list_deals(conn: Conn, today: Today):
    return deal_rows(conn, today)


@router.post("", status_code=201, response_model=DealOut)
def add_deal(body: DealIn, conn: Conn, today: Today):
    deal_id = rules.create_deal(conn, **body.model_dump())
    return _deal_or_404(conn, deal_id, today)


@router.get("/{deal_id}", response_model=DealOut)
def get_deal(deal_id: int, conn: Conn, today: Today):
    return _deal_or_404(conn, deal_id, today)


@router.patch("/{deal_id}", response_model=DealOut)
def edit_deal(deal_id: int, body: DealUpdate, conn: Conn, today: Today):
    _deal_or_404(conn, deal_id, today)
    rules.update_deal(conn, deal_id, sent_changes(body, nullable=frozenset({"main_contact_id"})), today)
    return _deal_or_404(conn, deal_id, today)


@router.post("/{deal_id}/move", response_model=DealOut)
def move_deal(deal_id: int, body: Move, conn: Conn, today: Today):
    """A drop on the board: the new stage, and the card it was dropped above, or null for the bottom (PIPE-3)."""
    _deal_or_404(conn, deal_id, today)
    rules.move_deal(conn, deal_id, body.stage, body.before_id, today)
    return _deal_or_404(conn, deal_id, today)


@router.delete("/{deal_id}", status_code=204)
def delete_deal(deal_id: int, conn: Conn, today: Today):
    """Deletes the deal. The database deletes its activities (DEAL-7)."""
    _deal_or_404(conn, deal_id, today)
    conn.execute(delete(deals).where(deals.c.id == deal_id))
    return Response(status_code=204)


@router.get("/{deal_id}/impact", response_model=DealImpact)
def deal_impact(deal_id: int, conn: Conn, today: Today):
    _deal_or_404(conn, deal_id, today)
    count = conn.execute(select(func.count()).where(activities.c.deal_id == deal_id)).scalar_one()
    return {"activities": count}


@router.get("/{deal_id}/timeline", response_model=list[Entry])
def deal_timeline(deal_id: int, conn: Conn, today: Today):
    _deal_or_404(conn, deal_id, today)
    return activities_module.deal_timeline(conn, deal_id)
