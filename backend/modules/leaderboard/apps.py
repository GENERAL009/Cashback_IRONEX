from django.apps import AppConfig


class LeaderboardConfig(AppConfig):
    name = "modules.leaderboard"

    def ready(self):
        from . import handlers  # noqa: F401
