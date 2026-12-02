"""GET /api/dashboard: every figure the dashboard shows (DASH-1 to DASH-7), worked out from the saved data on
each request (DASH-8). Months are grouped in Python, so the queries carry no SQLite-only date functions."""

from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import Connection, func, select

from backend import activities as activities_module
from backend import rules, settings
from backend.activities import Entry
from backend.db import connection
from backend.tables import deals

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])
Conn = Annotated[Connection, Depends(connection, scope="function")]
Today = Annotated[date, Depends(settings.today)]

RECENT_ENTRIES = 15
MONTHS = 12


class Totals(BaseModel):
    count: int
    value: int
    expected_revenue: int


class StageTotals(Totals):
    stage: str


class MonthTotals(BaseModel):
    month: date
    count: int
    value: int


class FunnelStep(BaseModel):
    stage: str
    count: int
    value: int
    share: int


class FollowUpCounts(BaseModel):
    overdue: int
    due_today: int


class Dashboard(BaseModel):
    today: date
    open_pipeline: Totals
    by_stage: list[StageTotals]
    won_this_month: MonthTotals
    won_last_month: MonthTotals
    follow_up_counts: FollowUpCounts
    won_by_month: list[MonthTotals]
    funnel: list[FunnelStep]
    follow_ups: list[Entry]
    recent: list[Entry]


def _month_start(day: date, months_back: int = 0) -> date:
    index = day.year * 12 + day.month - 1 - months_back
    return date(index // 12, index % 12 + 1, 1)


def _share(part: int, whole: int) -> int:
    """A whole percentage, halves up."""
    return (part * 200 + whole) // (whole * 2) if whole else 0


def open_pipeline(conn: Connection) -> tuple[dict, list[dict]]:
    """Open deals overall and for each open stage (DASH-1, DASH-4)."""
    rows = {
        row.stage: row
        for row in conn.execute(
            select(
                deals.c.stage,
                func.count().label("count"),
                func.coalesce(func.sum(deals.c.value), 0).label("value"),
                func.coalesce(func.sum(deals.c.value * deals.c.probability), 0).label("weighted"),
            )
            .where(deals.c.stage.in_(rules.OPEN_STAGES))
            .group_by(deals.c.stage)
        )
    }
    by_stage = []
    total_count = total_value = total_weighted = 0
    for stage in rules.OPEN_STAGES:
        row = rows.get(stage)
        count, value, weighted = (row.count, row.value, row.weighted) if row else (0, 0, 0)
        by_stage.append({"stage": stage, "count": count, "value": value, "expected_revenue": (weighted + 50) // 100})
        total_count += count
        total_value += value
        total_weighted += weighted
    # Rounded once, on the total (DEAL-4).
    total = {"count": total_count, "value": total_value, "expected_revenue": (total_weighted + 50) // 100}
    return total, by_stage


def won_by_month(conn: Connection, today: date) -> list[dict]:
    """Revenue and deals won in each of the last 12 months, this one included, by close date (DASH-2, DASH-3)."""
    first = _month_start(today, MONTHS - 1)
    after = _month_start(today, -1)
    months = {_month_start(today, back): {"count": 0, "value": 0} for back in range(MONTHS - 1, -1, -1)}
    won = conn.execute(
        select(deals.c.close_date, deals.c.value).where(
            deals.c.stage == "won", deals.c.close_date >= first, deals.c.close_date < after
        )
    )
    for row in won:
        month = months[_month_start(row.close_date)]
        month["count"] += 1
        month["value"] += row.value
    return [{"month": month, **totals} for month, totals in months.items()]


def funnel(conn: Connection) -> list[dict]:
    """Every deal of all time, counted at each step up to the furthest stage it reached (DASH-5, Concern 5)."""
    reached = {
        row.furthest_stage: row
        for row in conn.execute(
            select(
                deals.c.furthest_stage, func.count().label("count"), func.sum(deals.c.value).label("value")
            ).group_by(deals.c.furthest_stage)
        )
    }
    totals: list[tuple[str, int, int]] = []
    for index, stage in enumerate(rules.REACHED_ORDER):
        at_or_beyond = [reached[s] for s in rules.REACHED_ORDER[index:] if s in reached]
        totals.append((stage, sum(r.count for r in at_or_beyond), sum(r.value for r in at_or_beyond)))
    first_value = totals[0][2]
    return [
        {"stage": stage, "count": count, "value": value, "share": _share(value, first_value)}
        for stage, count, value in totals
    ]


@router.get("", response_model=Dashboard)
def get_dashboard(conn: Conn, today: Today):
    total, by_stage = open_pipeline(conn)
    months = won_by_month(conn, today)
    follow_ups = activities_module.open_follow_ups(conn)
    return {
        "today": today,
        "open_pipeline": total,
        "by_stage": by_stage,
        "won_this_month": months[-1],
        "won_last_month": months[-2],
        "follow_up_counts": {
            "overdue": sum(1 for f in follow_ups if f["follow_up_date"] < today),
            "due_today": sum(1 for f in follow_ups if f["follow_up_date"] == today),
        },
        "won_by_month": months,
        "funnel": funnel(conn),
        "follow_ups": follow_ups,
        "recent": activities_module.recent_entries(conn, RECENT_ENTRIES),
    }
