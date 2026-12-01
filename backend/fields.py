"""Request field types the record modules share, so trimming and empty values work the same everywhere."""

from typing import Annotated, Any

from pydantic import BaseModel, BeforeValidator, EmailStr, StringConstraints

from backend.rules import FieldError


def _blank_to_none(value: Any) -> Any:
    if isinstance(value, str):
        value = value.strip()
        return value or None
    return value


RequiredText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
OptionalText = Annotated[str | None, BeforeValidator(_blank_to_none)]
OptionalEmail = Annotated[EmailStr | None, BeforeValidator(_blank_to_none)]


def sent_changes(model: BaseModel, nullable: frozenset[str] = frozenset()) -> dict[str, Any]:
    """The fields a PATCH sent. A field that can't be empty can't be sent as null either."""
    values = model.model_dump(exclude_unset=True)
    for key, value in values.items():
        if value is None and key not in nullable:
            raise FieldError(key, "This can't be empty")
    return values
