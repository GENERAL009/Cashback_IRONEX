from uuid import UUID

from django.db import transaction
from django.db.models import OuterRef, Subquery

from modules.core.errors import AppError

from .models import CashbackRate, CoinEntry, Level, Wallet


def list_levels():
    """Faol bosqichlar, har biri joriy asosiy foizi bilan."""
    base_rate = CashbackRate.objects.filter(
        level=OuterRef("pk"), category=None, valid_to=None
    ).values("rate_bps")
    return Level.objects.filter(is_active=True).annotate(rate_bps=Subquery(base_rate))


@transaction.atomic
def post_coins(
    *,
    usta_id: UUID,
    amount: int,
    kind: CoinEntry.Kind,
    idempotency_key: str,
    allow_negative: bool = False,
    ref_type: str = "",
    ref_id: UUID | None = None,
    comment: str = "",
    created_by=None,
) -> CoinEntry:
    """Balansni o'zgartiradigan yagona yo'l (docs 5.8).

    Bir xil kalit bilan qayta chaqirilsa, eski yozuv qaytadi va coin ikki marta yozilmaydi.
    `allow_negative` faqat tovar qaytarilganda ishlatiladi.
    """
    wallet = Wallet.objects.select_for_update().get(usta_id=usta_id)

    existing = CoinEntry.objects.filter(idempotency_key=idempotency_key).first()
    if existing:
        if (existing.usta_id, existing.amount, existing.kind) != (usta_id, amount, kind):
            raise AppError("idempotency_conflict", "Bu kalit boshqa amal uchun ishlatilgan")
        return existing

    balance = wallet.balance + amount
    if amount < 0 and balance < 0 and not allow_negative:
        raise AppError("insufficient_coins", "Coin yetarli emas")

    entry = CoinEntry.objects.create(
        usta_id=usta_id,
        amount=amount,
        kind=kind,
        idempotency_key=idempotency_key,
        balance_after=balance,
        ref_type=ref_type,
        ref_id=ref_id,
        comment=comment,
        created_by=created_by,
    )
    wallet.balance = balance
    wallet.save(update_fields=["balance", "updated_at"])
    return entry
