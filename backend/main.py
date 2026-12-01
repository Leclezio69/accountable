"""The FastAPI app. Run with: uvicorn backend.main:create_app --factory"""

import logging
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

from backend import activities, contacts, dashboard, deals, organizations, settings
from backend.db import create_schema, make_engine
from backend.rules import FieldError
from backend.seed import seed

logger = logging.getLogger(__name__)

FORM_MESSAGE = "Check the highlighted fields."


def create_app(database: Path | None = None) -> FastAPI:
    path = database or settings.database_path()
    is_new = not path.exists()
    engine = make_engine(path)
    create_schema(engine)
    if is_new:
        # The first start fills a new database with the sample data (DATA-1). An existing one is left alone.
        with engine.begin() as conn:
            seed(conn, settings.today())

    app = FastAPI(title="Accountable")
    app.state.engine = engine
    for module in (organizations, contacts, deals, activities, dashboard):
        app.include_router(module.router)
    _add_error_handlers(app)
    return app


# --- Errors: one JSON shape, {"message": ..., "fields": {...}} ---


def _field_message(error: dict) -> str:
    kind = error["type"]
    context = error.get("ctx") or {}
    if kind in ("missing", "string_too_short") or ("input" in error and error["input"] is None):
        return "This can't be empty"
    if kind == "string_too_long":
        return f"Use {context.get('max_length')} characters or fewer"
    if kind in ("int_parsing", "int_type", "int_from_float"):
        return "Enter a whole number"
    if kind == "greater_than_equal":
        return f"Enter {context.get('ge')} or more"
    if kind == "less_than_equal":
        return f"Enter {context.get('le')} or less"
    if kind.startswith("date_") or kind.startswith("datetime_") or kind == "timezone_aware":
        return "Enter a valid date"
    if kind in ("literal_error", "enum"):
        return "Choose one of the options"
    if kind == "value_error" and "email" in error.get("msg", ""):
        return "Enter a valid email address, such as dana@example.com"
    return error.get("msg", "This isn't valid")


def _field_name(error: dict) -> str:
    location = [part for part in error.get("loc", ()) if part not in ("body", "path", "query")]
    return str(location[0]) if location else "request"


def _add_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(RequestValidationError)
    async def _validation(_request: Request, exc: RequestValidationError) -> JSONResponse:
        fields: dict[str, str] = {}
        for error in exc.errors():
            fields.setdefault(_field_name(error), _field_message(error))
        return JSONResponse(status_code=422, content={"message": FORM_MESSAGE, "fields": fields})

    @app.exception_handler(FieldError)
    async def _rule(_request: Request, exc: FieldError) -> JSONResponse:
        return JSONResponse(status_code=422, content={"message": exc.message, "fields": {exc.field: exc.message}})

    @app.exception_handler(HTTPException)
    async def _http(_request: Request, exc: HTTPException) -> JSONResponse:
        return JSONResponse(status_code=exc.status_code, content={"message": str(exc.detail)}, headers=exc.headers)

    @app.exception_handler(Exception)
    async def _unexpected(_request: Request, exc: Exception) -> JSONResponse:
        logger.exception("Unexpected error", exc_info=exc)
        return JSONResponse(
            status_code=500, content={"message": "Something went wrong on the server, so the change wasn't saved."}
        )
