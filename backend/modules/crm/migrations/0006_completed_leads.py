from django.db import migrations


def mark_completed(apps, schema_editor):
    """Oxirgi zakazi bajarilgan mijoz yozuvlari yangi "completed" holatiga o'tadi."""
    Lead = apps.get_model("crm", "Lead")
    SalesOrder = apps.get_model("crm", "SalesOrder")
    for lead in Lead.objects.filter(status="ordered").iterator():
        last = SalesOrder.objects.filter(lead=lead).order_by("-created_at").first()
        if last and last.status == "completed":
            Lead.objects.filter(pk=lead.pk).update(status="completed")


def mark_ordered(apps, schema_editor):
    apps.get_model("crm", "Lead").objects.filter(status="completed").update(status="ordered")


class Migration(migrations.Migration):

    dependencies = [("crm", "0005_ui_fields")]

    operations = [migrations.RunPython(mark_completed, mark_ordered)]
