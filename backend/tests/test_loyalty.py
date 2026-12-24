import pytest
from django.db import DatabaseError, transaction

from modules.core.errors import AppError
from modules.loyalty import rules
from modules.loyalty.models import CoinEntry, Wallet
from modules.loyalty.services import post_coins


def test_example_from_docs():
    """docs/02-biznes-qoidalar.md, 2.4 dagi misol."""
    assert rules.coins_for(24_000_000, 250) == 600_000
    assert rules.ball_for(24_000_000) == 2_400


def test_rate_is_capped():
    assert rules.effective_rate(950, 100, max_rate_bps=1000) == 1000


def test_same_key_posts_coins_once(usta):
    for _ in range(2):
        post_coins(usta_id=usta.pk, amount=500, kind="cashback", idempotency_key="accrual:1")
    assert Wallet.objects.get(usta=usta).balance == 500
    assert CoinEntry.objects.count() == 1


def test_same_key_for_other_operation_is_rejected(usta):
    post_coins(usta_id=usta.pk, amount=500, kind="cashback", idempotency_key="k")
    with pytest.raises(AppError, match="boshqa amal"):
        post_coins(usta_id=usta.pk, amount=900, kind="cashback", idempotency_key="k")


def test_cannot_spend_more_than_balance(usta):
    with pytest.raises(AppError, match="yetarli emas"):
        post_coins(usta_id=usta.pk, amount=-1, kind="gift_purchase", idempotency_key="buy:1")
    assert Wallet.objects.get(usta=usta).balance == 0


def test_reversal_may_go_negative(usta):
    post_coins(
        usta_id=usta.pk,
        amount=-700,
        kind="cashback_reversal",
        idempotency_key="reverse:1",
        allow_negative=True,
    )
    assert Wallet.objects.get(usta=usta).balance == -700


def test_database_blocks_editing_entries(usta):
    entry = post_coins(usta_id=usta.pk, amount=1, kind="promo", idempotency_key="p")
    for change in (
        lambda: CoinEntry.objects.filter(pk=entry.pk).update(amount=999),
        lambda: CoinEntry.objects.filter(pk=entry.pk).delete(),
    ):
        with pytest.raises(DatabaseError), transaction.atomic():
            change()
