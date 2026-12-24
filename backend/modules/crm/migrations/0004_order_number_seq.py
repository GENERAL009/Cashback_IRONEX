from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [("crm", "0003_business_flows")]

    operations = [
        migrations.RunSQL(
            sql="CREATE SEQUENCE crm_order_number_seq",
            reverse_sql="DROP SEQUENCE crm_order_number_seq",
        ),
    ]
