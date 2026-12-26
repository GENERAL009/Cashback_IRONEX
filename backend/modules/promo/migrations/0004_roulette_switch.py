from django.db import migrations


def keep_roulette_off(apps, schema_editor):
    """Ilgari ruletka hamma versiyani o'chirib to'xtatilardi, endi buning uchun sozlama bor."""
    campaigns = apps.get_model("promo", "RouletteCampaign").objects
    last = campaigns.order_by("-version").first()
    if last is None or campaigns.filter(is_active=True).exists():
        return
    campaigns.filter(pk=last.pk).update(is_active=True)
    apps.get_model("core", "Setting").objects.update_or_create(
        key="roulette_enabled", defaults={"value": False}
    )


class Migration(migrations.Migration):
    dependencies = [
        ("core", "0004_remove_cashback_settings"),
        ("promo", "0003_remove_rate_boost"),
    ]

    operations = [migrations.RunPython(keep_roulette_off, migrations.RunPython.noop)]
