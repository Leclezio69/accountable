"""Sample data (spec 2.9): a small business that sells services and software to other companies.

Every name below is made up. Websites and emails use the reserved .example domain, and phone numbers use the
reserved 555-01xx range. Dates are worked out from `today`, so late deals and overdue follow-ups exist whatever
day it runs. A fixed random seed makes the same date give the same records every time.

Run it with `npm run seed`, or `uv run python -m backend.seed`.
"""

import calendar
import random
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta

from sqlalchemy import Connection, delete, insert, select

from backend import rules, settings
from backend.db import create_schema, make_engine
from backend.tables import activities, contacts, deals, organizations

RANDOM_SEED = 2026

# Name, industry, website domain, area code.
ORGANIZATIONS = [
    ("Brightpath Logistics", "Logistics", "brightpath-logistics", "312"),
    ("Harborline Freight", "Logistics", "harborline-freight", "206"),
    ("Kestrel Media", "Media", "kestrel-media", "212"),
    ("Mesa Verde Dental", "Healthcare", "mesa-verde-dental", "505"),
    ("Cedar & Main Clinics", "Healthcare", "cedar-main-clinics", "614"),
    ("Larkspur Financial", "Financial services", "larkspur-financial", "617"),
    ("Bluewater Credit Union", "Financial services", "bluewater-cu", "813"),
    ("Old Mill Bakery Co.", "Food and beverage", "oldmill-bakery", "802"),
    ("Northfield Academy", "Education", "northfield-academy", "612"),
    ("Pinecrest Legal Partners", "Professional services", "pinecrest-legal", "919"),
    ("Redwood Analytics", "Professional services", "redwood-analytics", "415"),
    ("Silverleaf Hotels", "Hospitality", "silverleaf-hotels", "702"),
    ("Ironbridge Manufacturing", "Manufacturing", "ironbridge-mfg", "414"),
    ("Tallgrass Outfitters", "Retail", "tallgrass-outfitters", "303"),
    ("Quarry Lane Builders", "Construction", "quarry-lane-builders", "512"),
]

# Name, job title, organization (None for a lead with no organization yet), status.
# Main contacts of won deals start as qualified, and winning makes them customers through the rules (STG-4).
CONTACTS = [
    ("Dana Ortiz", "Operations director", "Brightpath Logistics", "qualified"),
    ("Kofi Mensah", "Warehouse manager", "Brightpath Logistics", "qualified"),
    ("Erin Doyle", "Procurement lead", "Brightpath Logistics", "customer"),
    ("Marcus Bell", "Head of fleet operations", "Harborline Freight", "qualified"),
    ("Aisha Grant", "Dispatch manager", "Harborline Freight", "lead"),
    ("Peter Lindqvist", "Finance director", "Harborline Freight", "qualified"),
    ("Theo Nakamura", "Head of digital", "Kestrel Media", "qualified"),
    ("Maya Ellison", "Managing editor", "Kestrel Media", "lead"),
    ("Grant Whitfield", "Chief technology officer", "Kestrel Media", "qualified"),
    ("Priya Raman", "Practice manager", "Mesa Verde Dental", "qualified"),
    ("Carlos Medina", "Office administrator", "Mesa Verde Dental", "lead"),
    ("Joy Park", "Lead hygienist", "Mesa Verde Dental", "lead"),
    ("Lena Fischer", "Clinical systems lead", "Cedar & Main Clinics", "qualified"),
    ("Arjun Patel", "Medical director", "Cedar & Main Clinics", "qualified"),
    ("Monica Reyes", "Records supervisor", "Cedar & Main Clinics", "lead"),
    ("Owen Fitzgerald", "VP of operations", "Larkspur Financial", "qualified"),
    ("Natalie Chu", "Head of risk", "Larkspur Financial", "qualified"),
    ("Victor Hale", "IT director", "Larkspur Financial", "customer"),
    ("Ian McAllister", "Chief operating officer", "Bluewater Credit Union", "qualified"),
    ("Rachel Stein", "Member services manager", "Bluewater Credit Union", "qualified"),
    ("Tom Becker", "IT security lead", "Bluewater Credit Union", "lead"),
    ("Hannah Cole", "Owner", "Old Mill Bakery Co.", "lead"),
    ("Ben Archer", "Store manager", "Old Mill Bakery Co.", "lead"),
    ("Lucia Romano", "Marketing lead", "Old Mill Bakery Co.", "lead"),
    ("Gloria Mendes", "Director of IT", "Northfield Academy", "qualified"),
    ("Samuel Ortiz", "Head of admissions", "Northfield Academy", "qualified"),
    ("Irene Walsh", "Business manager", "Northfield Academy", "lead"),
    ("Celia Brooks", "Managing partner", "Pinecrest Legal Partners", "qualified"),
    ("Douglas Reed", "Office manager", "Pinecrest Legal Partners", "qualified"),
    ("Hana Sato", "Senior paralegal", "Pinecrest Legal Partners", "lead"),
    ("Simone Hart", "Partner", "Redwood Analytics", "qualified"),
    ("Nadia Karim", "Data lead", "Redwood Analytics", "qualified"),
    ("Ethan Cole", "Account director", "Redwood Analytics", "lead"),
    ("Rafael Ortega", "Director of guest experience", "Silverleaf Hotels", "qualified"),
    ("Chloe Martin", "Revenue manager", "Silverleaf Hotels", "qualified"),
    ("Andre Boyd", "IT manager", "Silverleaf Hotels", "customer"),
    ("Ruth Adeyemi", "Plant manager", "Ironbridge Manufacturing", "qualified"),
    ("Greg Novak", "Maintenance lead", "Ironbridge Manufacturing", "qualified"),
    ("Felicia Tran", "Supply chain analyst", "Ironbridge Manufacturing", "lead"),
    ("Jordan Pike", "Head of retail operations", "Tallgrass Outfitters", "qualified"),
    ("Megan Ross", "Ecommerce manager", "Tallgrass Outfitters", "customer"),
    ("Liam Foster", "Store operations analyst", "Tallgrass Outfitters", "lead"),
    ("Wes Harmon", "Project director", "Quarry Lane Builders", "qualified"),
    ("Rosa Delgado", "Estimator", "Quarry Lane Builders", "qualified"),
    ("Kyle Bennett", "Site manager", "Quarry Lane Builders", "lead"),
    ("Jamie Rivera", "Independent consultant", None, "lead"),
    ("Priyanka Desai", "Founder", None, "lead"),
    ("Marco Bianchi", "Operations consultant", None, "lead"),
    ("Sofia Lindgren", "Event organizer", None, "lead"),
    ("Oliver Brandt", "IT advisor", None, "lead"),
]


@dataclass(frozen=True)
class DealSpec:
    name: str
    organization: str
    contact: str
    stage: str
    value: int
    # Open and lost deals: days from today. Won deals: (months back, day of the month), or None for today.
    close: int | tuple[int, int] | None
    probability: int | None = None
    # The furthest stage, when the deal moved back from it.
    furthest: str | None = None
    # Open deals: days since the last change of stage.
    last_moved: int = 0


# Listed in board order, top of each column first. Six new, six qualified, six proposal, five negotiation,
# eleven won and six lost (spec 2.9).
DEALS = [
    DealSpec("Fleet tracking pilot", "Harborline Freight", "Marcus Bell", "new", 18_000, 75, last_moved=3),
    DealSpec("Newsroom CMS migration", "Kestrel Media", "Theo Nakamura", "new", 64_000, 111, last_moved=13),
    DealSpec("Front desk software", "Mesa Verde Dental", "Priya Raman", "new", 9_500, 52, last_moved=20),
    DealSpec("Data warehouse review", "Larkspur Financial", "Owen Fitzgerald", "new", 42_000, 96, last_moved=26),
    DealSpec("Loyalty app discovery", "Old Mill Bakery Co.", "Hannah Cole", "new", 7_500, 40, last_moved=5),
    DealSpec("Campus Wi-Fi audit", "Northfield Academy", "Gloria Mendes", "new", 12_000, 89, last_moved=34),
    DealSpec("Warehouse scanning rollout", "Brightpath Logistics", "Dana Ortiz", "qualified", 56_000, 47, last_moved=8),
    DealSpec(
        "Member onboarding flow", "Bluewater Credit Union", "Ian McAllister", "qualified", 31_000, -9, last_moved=30
    ),
    DealSpec("Patient portal refresh", "Cedar & Main Clinics", "Lena Fischer", "qualified", 38_500, 19, last_moved=41),
    DealSpec(
        "Matter management setup",
        "Pinecrest Legal Partners",
        "Celia Brooks",
        "qualified",
        22_500,
        12,
        probability=30,
        last_moved=17,
    ),
    DealSpec("Booking engine integration", "Silverleaf Hotels", "Rafael Ortega", "qualified", 27_000, 61, last_moved=6),
    DealSpec(
        "Shop floor dashboards",
        "Ironbridge Manufacturing",
        "Ruth Adeyemi",
        "qualified",
        19_500,
        67,
        furthest="proposal",
        last_moved=10,
    ),
    DealSpec(
        "Claims workflow automation",
        "Larkspur Financial",
        "Owen Fitzgerald",
        "proposal",
        118_000,
        57,
        probability=40,
        last_moved=22,
    ),
    DealSpec("Route planning license", "Harborline Freight", "Marcus Bell", "proposal", 74_000, 23, last_moved=15),
    DealSpec("Point of sale upgrade", "Tallgrass Outfitters", "Jordan Pike", "proposal", 33_500, -16, last_moved=37),
    DealSpec("Analytics retainer 2027", "Redwood Analytics", "Simone Hart", "proposal", 48_000, 16, last_moved=9),
    DealSpec("Project tracking suite", "Quarry Lane Builders", "Wes Harmon", "proposal", 26_000, 44, last_moved=19),
    DealSpec("Guest Wi-Fi and analytics", "Silverleaf Hotels", "Rafael Ortega", "proposal", 15_500, 31, last_moved=1),
    DealSpec(
        "Fleet telematics, phase 2", "Brightpath Logistics", "Dana Ortiz", "negotiation", 142_000, 11, last_moved=7
    ),
    DealSpec(
        "Inventory forecasting", "Ironbridge Manufacturing", "Ruth Adeyemi", "negotiation", 88_500, 38, last_moved=12
    ),
    DealSpec("Records digitization", "Cedar & Main Clinics", "Lena Fischer", "negotiation", 61_500, 5, last_moved=14),
    DealSpec(
        "Compliance reporting", "Bluewater Credit Union", "Ian McAllister", "negotiation", 52_000, 18, last_moved=5
    ),
    DealSpec(
        "Learning platform renewal", "Northfield Academy", "Gloria Mendes", "negotiation", 24_000, -5, last_moved=28
    ),
    DealSpec("Analytics onboarding", "Redwood Analytics", "Simone Hart", "won", 31_500, None),
    DealSpec("Predictive maintenance", "Ironbridge Manufacturing", "Ruth Adeyemi", "won", 104_000, (1, 28)),
    DealSpec("Fraud alerts", "Bluewater Credit Union", "Ian McAllister", "won", 72_000, (2, 23)),
    DealSpec("Ecommerce storefront", "Tallgrass Outfitters", "Jordan Pike", "won", 29_000, (3, 19)),
    DealSpec("Bid estimating tool", "Quarry Lane Builders", "Wes Harmon", "won", 37_500, (3, 6)),
    DealSpec("Room service ordering", "Silverleaf Hotels", "Rafael Ortega", "won", 18_000, (5, 25)),
    DealSpec("Telehealth module", "Cedar & Main Clinics", "Lena Fischer", "won", 54_000, (6, 14)),
    DealSpec("Ledger migration", "Larkspur Financial", "Owen Fitzgerald", "won", 96_000, (8, 27)),
    DealSpec("Scheduling system", "Mesa Verde Dental", "Priya Raman", "won", 12_500, (8, 9)),
    DealSpec("Website rebuild", "Kestrel Media", "Theo Nakamura", "won", 21_500, (9, 11)),
    DealSpec("Dispatch board", "Brightpath Logistics", "Dana Ortiz", "won", 46_000, (11, 16)),
    DealSpec("Brand refresh", "Tallgrass Outfitters", "Jordan Pike", "lost", 11_000, -11, furthest="qualified"),
    DealSpec("Energy monitoring", "Ironbridge Manufacturing", "Ruth Adeyemi", "lost", 41_000, -46, furthest="new"),
    DealSpec("Ad sales platform", "Kestrel Media", "Theo Nakamura", "lost", 58_000, -60, furthest="proposal"),
    DealSpec("Alumni giving site", "Northfield Academy", "Gloria Mendes", "lost", 16_000, -137, furthest="negotiation"),
    DealSpec("Fleet fuel cards", "Harborline Freight", "Marcus Bell", "lost", 23_000, -179, furthest="qualified"),
    DealSpec("Kiosk ordering", "Old Mill Bakery Co.", "Hannah Cole", "lost", 8_500, -233, furthest="proposal"),
]

# Follow-ups: type, description, "contact" or "deal", its name, due (days from today), logged (days ago), done.
# Four overdue, two due today, five in the next 7 days, four later and five done.
FOLLOW_UPS = [
    ("call", "Check Jordan has the point of sale proposal", "deal", "Point of sale upgrade", -9, 16, False),
    ("email", "Send the revised quote for the scanning rollout", "deal", "Warehouse scanning rollout", -5, 12, False),
    ("call", "Call Ian about the onboarding timeline", "contact", "Ian McAllister", -3, 10, False),
    ("call", "Book the renewal review with Gloria", "deal", "Learning platform renewal", -2, 9, False),
    ("call", "Confirm the contract changes with Dana", "deal", "Fleet telematics, phase 2", 0, 6, False),
    ("email", "Ask Lena how the records pilot went", "contact", "Lena Fischer", 0, 4, False),
    ("email", "Share a sample compliance report", "deal", "Compliance reporting", 2, 1, False),
    ("call", "Intro call with Theo and his CTO", "contact", "Theo Nakamura", 3, 2, False),
    ("email", "Send Simone the retail case study", "deal", "Analytics retainer 2027", 4, 3, False),
    ("note", "Demo the booking engine to Rafael", "deal", "Booking engine integration", 5, 1, False),
    ("call", "Check budget timing with Owen", "deal", "Claims workflow automation", 6, 2, False),
    ("call", "Quarterly check-in with Priya", "contact", "Priya Raman", 15, 8, False),
    ("note", "Plan the phase 2 kickoff with Ruth", "deal", "Inventory forecasting", 36, 3, False),
    ("email", "Send Marcus the route planning pricing", "deal", "Route planning license", 21, 1, False),
    ("note", "Follow up with Hannah about the loyalty app budget", "contact", "Hannah Cole", 50, 5, False),
    ("email", "Send Wes the project tracking demo recording", "deal", "Project tracking suite", -6, 20, True),
    ("call", "Confirm the Wi-Fi survey dates with Rafael", "deal", "Guest Wi-Fi and analytics", -10, 24, True),
    ("email", "Send Celia the engagement letter draft", "contact", "Celia Brooks", -14, 28, True),
    ("call", "Check Owen received the ledger migration invoice", "contact", "Owen Fitzgerald", -21, 35, True),
    ("email", "Book the patient portal workshop with Lena", "deal", "Patient portal refresh", -30, 44, True),
]

# The latest activities: type, description, "contact" or "deal", its name, days ago, time of day.
RECENT = [
    ("call", "Walked Dana through the phase 2 contract changes", "deal", "Fleet telematics, phase 2", 0, "09:15"),
    ("email", "Sent Rafael the integration scope and timeline", "deal", "Booking engine integration", 1, "16:30"),
    (
        "note",
        "Owen expects the budget to be approved at the next board meeting",
        "deal",
        "Claims workflow automation",
        2,
        "11:20",
    ),
    ("call", "Ruth wants forecasting live before the next stock count", "deal", "Inventory forecasting", 3, "15:45"),
    ("email", "Sent Lena the summary of the records pilot", "contact", "Lena Fischer", 4, "10:10"),
    ("note", "Met Hannah at the regional trade show. She wants a loyalty app", "contact", "Hannah Cole", 5, "09:00"),
    (
        "call",
        "Ian asked for a shorter onboarding timeline before he signs off",
        "deal",
        "Member onboarding flow",
        9,
        "16:15",
    ),
    ("email", "Sent Celia the price breakdown for matter management", "deal", "Matter management setup", 12, "14:40"),
    ("call", "First call with Theo about the newsroom CMS", "contact", "Theo Nakamura", 13, "10:30"),
    (
        "note",
        "Jordan is waiting on the store managers before picking a date",
        "deal",
        "Point of sale upgrade",
        16,
        "15:20",
    ),
]

# Templates for the rest of the 100 activities, by type. {first} is the contact's first name, {deal} the deal's name.
CONTACT_TEMPLATES = {
    "call": [
        "Checked in with {first} about plans for next quarter",
        "Call with {first} to go over the tools they use today",
        "Left a voicemail for {first}",
        "{first} asked for references from similar companies",
    ],
    "email": [
        "Sent {first} our overview deck",
        "Sent {first} a recap of our call",
        "Emailed {first} the customer story they asked for",
        "Answered {first}'s questions about pricing",
    ],
    "note": [
        "{first} prefers email to phone calls",
        "{first} signs off on software spending",
        "{first} said budgets are set at the start of each year",
        "Met {first} at an industry breakfast",
    ],
}
DEAL_TEMPLATES = {
    "call": [
        "Call with {first} about the {deal} timeline",
        "Went through the {deal} requirements with {first}",
        "Answered {first}'s questions about rolling out {deal}",
    ],
    "email": [
        "Sent {first} the proposal for {deal}",
        "Emailed {first} the updated scope for {deal}",
        "Sent {first} the security questionnaire for {deal}",
    ],
    "note": [
        "{first} wants a short pilot before committing to {deal}",
        "Their legal team is reviewing the {deal} contract",
        "{first} confirmed {deal} fits within this year's budget",
    ],
}

ACTIVITY_COUNT = 100


def seed(conn: Connection, today: date) -> None:
    """Replaces every record with fresh sample data, dated from `today`, inside the caller's transaction."""
    rng = random.Random(RANDOM_SEED)
    for table in (activities, deals, contacts, organizations):
        conn.execute(delete(table))

    org_ids = _add_organizations(conn)
    contact_ids = _add_contacts(conn, org_ids)
    deal_ids = _add_deals(conn, today, rng, org_ids, contact_ids)
    _add_activities(conn, today, rng, contact_ids, deal_ids)


def _add_organizations(conn: Connection) -> dict[str, int]:
    ids = {}
    for name, industry, domain, _area in ORGANIZATIONS:
        ids[name] = conn.execute(
            insert(organizations)
            .values(name=name, industry=industry, website=f"https://{domain}.example")
            .returning(organizations.c.id)
        ).scalar_one()
    return ids


def _add_contacts(conn: Connection, org_ids: dict[str, int]) -> dict[str, int]:
    domains = {name: (domain, area) for name, _industry, domain, area in ORGANIZATIONS}
    ids = {}
    for number, (name, job_title, organization, status) in enumerate(CONTACTS):
        domain, area = domains.get(organization, ("inbox", "646"))
        first, last = name.split(" ", 1)
        ids[name] = conn.execute(
            insert(contacts)
            .values(
                name=name,
                job_title=job_title,
                email=f"{first}.{last}@{domain}.example".lower(),
                phone=f"({area}) 555-01{number:02d}",
                organization_id=org_ids[organization] if organization else None,
                status=status,
            )
            .returning(contacts.c.id)
        ).scalar_one()
    return ids


def _add_deals(conn: Connection, today: date, rng: random.Random, org_ids, contact_ids) -> dict[str, int]:
    ids = {}
    # Each final change of stage puts the deal at the top of its column, so working from the bottom up leaves
    # every column in the listed order.
    for spec in reversed(DEALS):
        close_date = _close_date(spec, today)
        path = _stage_path(spec)
        final_change = _final_change_time(spec, close_date, today)
        gaps = [timedelta(days=rng.randint(5, 14), hours=rng.randint(-3, 3)) for _ in path]
        times = [final_change - sum(gaps[i + 1 :], timedelta()) for i in range(len(path))]

        deal_id = rules.create_deal(
            conn,
            name=spec.name,
            organization_id=org_ids[spec.organization],
            main_contact_id=contact_ids[spec.contact],
            stage="new",
            value=spec.value,
            close_date=close_date,
            probability=spec.probability if len(path) == 1 else None,
            now=times[0],
        )
        for step, (stage, moved_at) in enumerate(zip(path[1:], times[1:]), start=1):
            changes: dict = {"stage": stage}
            if step == len(path) - 1:
                changes["close_date"] = close_date
                if spec.probability is not None:
                    changes["probability"] = spec.probability
            rules.update_deal(conn, deal_id, changes, today, now=moved_at)
        ids[spec.name] = deal_id
    return ids


def _close_date(spec: DealSpec, today: date) -> date:
    if spec.close is None:
        return today
    if isinstance(spec.close, int):
        return today + timedelta(days=spec.close)
    months_back, day = spec.close
    year, month = today.year, today.month - months_back
    while month < 1:
        year, month = year - 1, month + 12
    return date(year, month, min(day, calendar.monthrange(year, month)[1]))


def _stage_path(spec: DealSpec) -> list[str]:
    """Every deal starts at New and moves one stage at a time to its furthest stage, then to where it is now."""
    order = rules.REACHED_ORDER
    if spec.stage == "won":
        return list(order)
    furthest = spec.furthest or spec.stage
    path = list(order[: order.index(furthest) + 1])
    if spec.stage != furthest:
        path.append(spec.stage)
    return path


def _final_change_time(spec: DealSpec, close_date: date, today: date) -> datetime:
    if spec.stage == "won":
        return _local(close_date, "08:40" if close_date == today else "10:00")
    if spec.stage == "lost":
        return _local(close_date, "11:00")
    return _local(today - timedelta(days=spec.last_moved), "13:30" if spec.last_moved else "08:05")


def _add_activities(conn: Connection, today: date, rng: random.Random, contact_ids, deal_ids) -> None:
    def add(type_: str, description: str, kind: str, name: str, occurred_at: datetime, **follow_up) -> None:
        target = {"contact_id": contact_ids[name]} if kind == "contact" else {"deal_id": deal_ids[name]}
        conn.execute(
            insert(activities).values(
                type=type_,
                description=description,
                occurred_at=occurred_at,
                created_at=occurred_at,
                updated_at=occurred_at,
                **target,
                **follow_up,
            )
        )

    for number, (type_, description, kind, name, due, logged, done) in enumerate(FOLLOW_UPS):
        at = f"{9 + number % 8:02d}:{number * 13 % 60:02d}"
        add(
            type_,
            description,
            kind,
            name,
            _local(today - timedelta(days=logged), at),
            follow_up_date=today + timedelta(days=due),
            done=done,
        )

    for type_, description, kind, name, days_ago, at in RECENT:
        add(type_, description, kind, name, _local(today - timedelta(days=days_ago), at))

    contact_by_name = {name: (job_title, organization) for name, job_title, organization, _status in CONTACTS}
    open_deals = [spec for spec in DEALS if spec.stage in rules.OPEN_STAGES]
    for _ in range(ACTIVITY_COUNT - len(FOLLOW_UPS) - len(RECENT)):
        type_ = rng.choice(("note", "call", "email"))
        when = _local(
            today - timedelta(days=rng.randint(6, 119)), f"{rng.randint(8, 17):02d}:{rng.choice((0, 15, 30, 45)):02d}"
        )
        if rng.random() < 0.5:
            name = rng.choice(list(contact_by_name))
            description = rng.choice(CONTACT_TEMPLATES[type_]).format(first=name.split()[0])
            add(type_, description, "contact", name, when)
        else:
            spec = rng.choice(open_deals)
            description = rng.choice(DEAL_TEMPLATES[type_]).format(first=spec.contact.split()[0], deal=spec.name)
            add(type_, description, "deal", spec.name, when)


def _local(day: date, at: str) -> datetime:
    """A local date and time of day, as an aware date-time."""
    return datetime.combine(day, time.fromisoformat(at)).astimezone()


def main() -> None:
    path = settings.database_path()
    engine = make_engine(path)
    create_schema(engine)
    with engine.begin() as conn:
        seed(conn, settings.today())
        counts = {table.name: len(conn.execute(select(table.c.id)).all()) for table in (organizations, contacts, deals)}
    engine.dispose()
    print(
        f"Reset {path} to the sample data: {counts['organizations']} organizations, {counts['contacts']} contacts, "
        f"{counts['deals']} deals and their activities. Refresh the browser to see it."
    )


if __name__ == "__main__":
    main()
