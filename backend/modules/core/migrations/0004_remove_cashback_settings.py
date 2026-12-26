from django.db import migrations

KEYS = ["cashback_hold_days", "client_attribution_days", "operator_approval_limit"]


def remove_settings(apps, schema_editor):
    apps.get_model("core", "Setting").objects.filter(key__in=KEYS).delete()


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0003_remove_telegram_settings"),
    ]

    operations = [
        migrations.RunPython(remove_settings, migrations.RunPython.noop),
    ]
