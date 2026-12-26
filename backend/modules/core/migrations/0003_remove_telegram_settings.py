from django.db import migrations

KEYS = ["telegram_bot_username", "telegram_confirm_minutes", "operators_chat_id"]


def remove_settings(apps, schema_editor):
    apps.get_model("core", "Setting").objects.filter(key__in=KEYS).delete()


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0002_business_flows"),
    ]

    operations = [
        migrations.RunPython(remove_settings, migrations.RunPython.noop),
    ]
