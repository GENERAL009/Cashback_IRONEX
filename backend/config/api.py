from django.conf import settings
from django.db import connection
from ninja import NinjaAPI

from modules.applications.api import staff_router as applications_staff
from modules.core.errors import register_error_handlers
from modules.identity.api import router as auth
from modules.loyalty.api import staff_router as loyalty_staff
from modules.loyalty.api import usta_router as loyalty_usta

api = NinjaAPI(
    title="IRONEX Cashback API",
    version="1.0.0",
    docs_url="/docs" if settings.DEBUG else None,
    openapi_url="/openapi.json" if settings.DEBUG else None,
)
register_error_handlers(api)


@api.get("/health", response=dict[str, str], tags=["system"])
def health(request):
    with connection.cursor() as cursor:
        cursor.execute("SELECT 1")
    return {"status": "ok"}


api.add_router("/auth", auth, tags=["auth"])
api.add_router("/usta", loyalty_usta, tags=["usta"])
api.add_router("/staff", loyalty_staff, tags=["staff"])
api.add_router("/staff", applications_staff, tags=["staff"])
