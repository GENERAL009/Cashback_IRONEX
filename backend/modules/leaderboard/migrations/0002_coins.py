from datetime import date, datetime, time

from django.db import migrations, models
from django.db.models import Sum
from django.utils import timezone

GRANTED_KINDS = ["grant", "adjustment", "cashback", "cashback_reversal"]


def _start(day):
    return timezone.make_aware(datetime.combine(day, time.min))


def fill(apps, schema_editor):
    """Yopilgan oylardagi o'rinlar o'zgarmaydi, yoniga o'sha oyda olingan coin yoziladi."""
    entries = apps.get_model("loyalty", "CoinEntry").objects.filter(kind__in=GRANTED_KINDS)
    for snapshot in apps.get_model("leaderboard", "LeaderboardSnapshot").objects.all():
        day = snapshot.period
        end = date(day.year + day.month // 12, day.month % 12 + 1, 1)
        month = entries.filter(created_at__gte=_start(day), created_at__lt=_start(end))
        total = month.filter(usta_id=snapshot.usta_id).aggregate(total=Sum("amount"))["total"]
        snapshot.coins = total or 0
        snapshot.save(update_fields=["coins"])


class Migration(migrations.Migration):
    dependencies = [
        ("leaderboard", "0001_initial"),
        ("loyalty", "0005_level_coins"),
    ]

    operations = [
        migrations.AddField(
            model_name="leaderboardsnapshot",
            name="coins",
            field=models.BigIntegerField(default=0),
            preserve_default=False,
        ),
        migrations.AlterField(
            model_name="leaderboardsnapshot", name="ball", field=models.IntegerField(default=0)
        ),
        migrations.RunPython(fill, migrations.RunPython.noop),
    ]
