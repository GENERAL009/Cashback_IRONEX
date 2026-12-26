from typing import Annotated

from django.core.exceptions import ValidationError
from ninja import Header, Schema
from pydantic import AfterValidator, StringConstraints

from .phone import normalize_phone


def _phone(value: str) -> str:
    try:
        return normalize_phone(value)
    except ValidationError as error:
        raise ValueError(error.message) from None


Phone = Annotated[str, AfterValidator(_phone)]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
OptionalName = Annotated[str, StringConstraints(strip_whitespace=True, max_length=100)]
Password = Annotated[str, StringConstraints(min_length=8, max_length=128)]
Reason = Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=255)]

# Qayta yuborilgan so'rov ikkinchi marta bajarilmasligi uchun (docs 6.1)
IdempotencyKey = Annotated[str, Header(alias="Idempotency-Key", min_length=8, max_length=100)]
OptionalIdempotencyKey = Annotated[
    str | None, Header(alias="Idempotency-Key", min_length=8, max_length=100)
]


class ReasonIn(Schema):
    reason: Reason


def file_url(asset) -> str | None:
    return asset.file.url if asset else None
