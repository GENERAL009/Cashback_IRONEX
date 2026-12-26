from django.conf import settings
from django.contrib import admin
from django.urls import path, re_path
from django.views.static import serve

from config.api import api
from modules.notifications.gateway import gateway

urlpatterns = [
    path("api/v1/", api.urls),
    path("gateway/", gateway.urls),
    # Sovg'a rasmlari. Server uchun S3 ga o'tiladi (docs 4.1)
    re_path(r"^api/media/(?P<path>.*)$", serve, {"document_root": settings.MEDIA_ROOT}),
]

# Django Admin faqat dasturchilar uchun va faqat o'qish rejimida
if settings.DEBUG:
    urlpatterns.append(path("django-admin/", admin.site.urls))
