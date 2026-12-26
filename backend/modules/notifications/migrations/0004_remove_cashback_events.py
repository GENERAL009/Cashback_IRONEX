from django.db import migrations

# Avtomatik cashback va mijoz yozdirish bilan birga ketgan xabarlar
REMOVED_EVENTS = [
    "cashback.available",
    "cashback.cancelled",
    "cashback.pending",
    "cashback.reversed",
    "order.created",
]


def clean(apps, schema_editor):
    events = apps.get_model("notifications", "OutboxEvent").objects
    events.filter(type__in=REMOVED_EVENTS).exclude(status="sent").delete()


class Migration(migrations.Migration):

    dependencies = [
        ("notifications", "0003_cabinet_only"),
    ]

    operations = [
        migrations.RunPython(clean, migrations.RunPython.noop),
    ]
