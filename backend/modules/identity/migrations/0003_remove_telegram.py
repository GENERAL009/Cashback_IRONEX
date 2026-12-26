from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        ("identity", "0002_business_flows"),
    ]

    operations = [
        migrations.DeleteModel(name="TelegramLinkToken"),
        migrations.DeleteModel(name="TelegramAccount"),
    ]
