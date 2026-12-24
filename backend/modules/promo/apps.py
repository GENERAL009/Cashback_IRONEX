from django.apps import AppConfig


class PromoConfig(AppConfig):
    name = "modules.promo"

    def ready(self):
        from . import handlers  # noqa: F401
