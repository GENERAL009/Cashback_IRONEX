from django.apps import AppConfig


class LoyaltyConfig(AppConfig):
    name = "modules.loyalty"

    def ready(self):
        from . import handlers  # noqa: F401
