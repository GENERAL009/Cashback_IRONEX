"""`Idempotency-Key` bilan kelgan so'rovni bir marta bajaradi (docs 6.1)."""

import json
from collections.abc import Callable
from uuid import UUID

from django.db import transaction
from django.http import JsonResponse
from ninja import Schema

from .crypto import hash_token
from .errors import AppError
from .models import IdempotencyRecord


def _to_json(schema: type[Schema], result: object) -> dict:
    return schema.from_orm(result).model_dump(mode="json")


def run_once(
    *,
    user_id: UUID,
    scope: str,
    key: str | None,
    schema: type[Schema],
    action: Callable[[], object],
    payload: object = None,
):
    """Birinchi so'rov natijasini saqlaydi, shu kalitli keyingisiga o'sha natijani qaytaradi.

    Bir vaqtda kelgan ikkinchi so'rov birinchisi tugashini kutadi. Xato bo'lsa yozuv ham bekor
    bo'ladi, shuning uchun o'sha kalit bilan qayta urinish mumkin.
    """
    if key is None:
        with transaction.atomic():
            return JsonResponse(_to_json(schema, action()))

    fingerprint = hash_token(json.dumps(payload, sort_keys=True, default=str))
    with transaction.atomic():
        record, created = IdempotencyRecord.objects.get_or_create(
            user_id=user_id, scope=scope, key=key, defaults={"payload_hash": fingerprint}
        )
        if not created:
            if record.payload_hash != fingerprint:
                raise AppError("idempotency_conflict", "Bu kalit boshqa so'rov uchun ishlatilgan")
            return JsonResponse(record.response)
        record.response = _to_json(schema, action())
        record.save(update_fields=["response"])
        # Saqlangan nusxaning o'zi qaytadi: birinchi va takroriy javob bir xil bo'ladi
        return JsonResponse(record.response)
