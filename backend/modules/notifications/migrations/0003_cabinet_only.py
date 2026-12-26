from django.db import migrations, models

# Bu voqealar faqat operatorlar guruhiga yoki SMS ga borardi, endi ularni qayta ishlovchi yo'q
REMOVED_EVENTS = [
    "application.new",
    "application.phone_exists",
    "application.rejected",
    "gift.overdue",
    "gift.requested",
    "leaderboard.closed",
    "lead.created",
    "wallet.mismatch",
]


def clean(apps, schema_editor):
    events = apps.get_model("notifications", "OutboxEvent").objects
    events.filter(type__in=REMOVED_EVENTS).exclude(status="sent").delete()
    # Sarlavhasiz yozuv: yuborilgan kirish kodining matnsiz izi
    apps.get_model("notifications", "Notification").objects.filter(title="").delete()


class Migration(migrations.Migration):

    dependencies = [
        ("notifications", "0002_ui_fields"),
    ]

    operations = [
        migrations.RunPython(clean, migrations.RunPython.noop),
        migrations.RemoveField(model_name="notification", name="channel"),
        migrations.RemoveField(model_name="notification", name="status"),
        migrations.AlterField(
            model_name="notification",
            name="title",
            field=models.CharField(max_length=100),
        ),
        migrations.AlterField(
            model_name="notification",
            name="text",
            field=models.TextField(),
        ),
    ]
