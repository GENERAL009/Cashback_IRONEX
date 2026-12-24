from django.apps import AppConfig


class ApplicationsConfig(AppConfig):
    name = "modules.applications"

    def ready(self):
        from . import handlers  # noqa: F401
