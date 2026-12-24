from django.apps import AppConfig


class CrmConfig(AppConfig):
    name = "modules.crm"

    def ready(self):
        from . import handlers  # noqa: F401
