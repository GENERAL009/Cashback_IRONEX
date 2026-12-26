from datetime import timedelta

from django.db import migrations, models
from django.db.models import Sum
from django.utils import timezone

GRANTED_KINDS = ["grant", "adjustment", "cashback", "cashback_reversal"]


def recalculate(apps, schema_editor):
    """Hamma usta oxirgi 90 kunda olgan coiniga mos bosqichga o'tadi."""
    today = timezone.localtime().replace(hour=0, minute=0, second=0, microsecond=0)
    coins = dict(
        apps.get_model("loyalty", "CoinEntry")
        .objects.filter(kind__in=GRANTED_KINDS, created_at__gte=today - timedelta(days=89))
        .values("usta_id")
        .annotate(total=Sum("amount"))
        .values_list("usta_id", "total")
    )
    levels = list(
        apps.get_model("loyalty", "Level").objects.filter(is_active=True).order_by("position")
    )
    for usta in apps.get_model("crm", "Usta").objects.all():
        total = max(coins.get(usta.pk, 0), 0)
        usta.level = [level for level in levels if level.min_coins <= total][-1]
        usta.save(update_fields=["level"])


class Migration(migrations.Migration):
    dependencies = [
        ("crm", "0007_admin_only_coins"),
        ("loyalty", "0005_level_coins"),
    ]

    operations = [
        migrations.RemoveField(model_name="usta", name="level_min_ball"),
        migrations.AddField(
            model_name="usta",
            name="level_dropped_at",
            field=models.DateField(blank=True, null=True),
        ),
        migrations.RunPython(recalculate, migrations.RunPython.noop),
    ]
