"""Settings read from the environment, and today's date as a dependency tests can replace."""

import os
from datetime import date
from pathlib import Path

DEFAULT_DATABASE = "data/accountable.db"


def database_path() -> Path:
    """The SQLite file, from ACCOUNTABLE_DB. Relative paths are relative to where the app starts."""
    return Path(os.environ.get("ACCOUNTABLE_DB", DEFAULT_DATABASE))


def today() -> date:
    """The computer's local date. Tests override this dependency to fix the day."""
    return date.today()
