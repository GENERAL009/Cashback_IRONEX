from django.apps import AppConfig


class RewardsConfig(AppConfig):
    name = "modules.rewards"

    def ready(self):
        from . import handlers  # noqa: F401
