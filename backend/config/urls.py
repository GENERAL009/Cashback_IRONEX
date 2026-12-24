from django.conf import settings
from django.contrib import admin
from django.urls import path

from config.api import api

urlpatterns = [path("api/v1/", api.urls)]

# Django Admin faqat dasturchilar uchun va faqat o'qish rejimida
if settings.DEBUG:
    urlpatterns.append(path("django-admin/", admin.site.urls))
