from django.db import migrations, models


def keep_applications(apps, schema_editor):
    """Bot tasdig'ini kutayotgan arizalar ham Invoice ga tushadi, tasdiqlangan raqam belgisi qoladi."""
    Application = apps.get_model("applications", "Application")
    Application.objects.filter(verification="telegram_ok").update(phone_confirmed=True)
    Application.objects.filter(status="awaiting_telegram").update(status="new")


class Migration(migrations.Migration):

    dependencies = [
        ("applications", "0004_work_answers"),
    ]

    operations = [
        migrations.AddField(
            model_name="application",
            name="phone_confirmed",
            field=models.BooleanField(default=False),
        ),
        migrations.RunPython(keep_applications, migrations.RunPython.noop),
        migrations.DeleteModel(name="TelegramToken"),
        migrations.RemoveField(model_name="application", name="channel"),
        migrations.RemoveField(model_name="application", name="verification"),
        migrations.RemoveField(model_name="application", name="telegram_id"),
        migrations.RemoveField(model_name="application", name="telegram_phone"),
        migrations.AlterField(
            model_name="application",
            name="status",
            field=models.CharField(
                choices=[
                    ("new", "New"),
                    ("in_review", "In Review"),
                    ("approved", "Approved"),
                    ("rejected", "Rejected"),
                ],
                default="new",
                max_length=20,
            ),
        ),
        migrations.RemoveConstraint(
            model_name="application", name="one_active_application_per_phone"
        ),
        migrations.AddConstraint(
            model_name="application",
            constraint=models.UniqueConstraint(
                condition=models.Q(("status__in", ["new", "in_review"])),
                fields=("phone",),
                name="one_active_application_per_phone",
            ),
        ),
    ]
