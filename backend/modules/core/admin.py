"""Barcha modullar jadvallarini Django Admin da faqat o'qish uchun ochadi."""

from django.apps import apps
from django.contrib import admin

SECRET_FIELDS = {"password", "totp_secret", "code_hash", "body", "pickup_code", "response"}


class ReadOnlyAdmin(admin.ModelAdmin):
    def get_exclude(self, request, obj=None):
        return [f.name for f in self.model._meta.fields if f.name in SECRET_FIELDS]

    def get_list_display(self, request):
        return [f.name for f in self.model._meta.fields if f.name not in SECRET_FIELDS]

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


for config in apps.get_app_configs():
    if config.name.startswith("modules."):
        for model in config.get_models():
            admin.site.register(model, ReadOnlyAdmin)
