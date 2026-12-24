from django.db import migrations

from modules.core.db import append_only


class Migration(migrations.Migration):
    dependencies = [("loyalty", "0001_initial")]

    operations = [
        append_only("loyalty_coinentry"),
        append_only("loyalty_ballentry"),
    ]
