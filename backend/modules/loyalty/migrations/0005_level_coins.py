from django.db import migrations, models

# Bosqich endi oxirgi davrda olingan coinga qaraydi: docs/README.md, T-4
MIN_COINS = [0, 1_000_000, 3_000_000, 6_000_000]


def fill(apps, schema_editor):
    """Admin bosqich qo'shgan bo'lsa, keyingilari ikki barobardan oshib boradi."""
    limits = list(MIN_COINS)
    active_first = apps.get_model("loyalty", "Level").objects.order_by("-is_active", "position")
    for index, level in enumerate(active_first):
        if index == len(limits):
            limits.append(limits[-1] * 2)
        level.min_coins = limits[index]
        level.save(update_fields=["min_coins"])


class Migration(migrations.Migration):
    dependencies = [("loyalty", "0004_coin_grants")]

    operations = [
        migrations.AddField(
            model_name="level",
            name="min_coins",
            field=models.PositiveBigIntegerField(default=0),
            preserve_default=False,
        ),
        migrations.RunPython(fill, migrations.RunPython.noop),
        migrations.RemoveField(model_name="level", name="min_ball"),
        migrations.AlterField(
            model_name="coingrant", name="ball", field=models.IntegerField(default=0)
        ),
    ]
