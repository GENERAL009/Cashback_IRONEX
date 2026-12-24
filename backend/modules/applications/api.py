from datetime import datetime
from uuid import UUID

from ninja import Router, Schema
from ninja.pagination import paginate

from modules.identity.permissions import staff_only

from .models import Application

staff_router = Router(auth=staff_only)


class ApplicationOut(Schema):
    id: UUID
    first_name: str
    last_name: str
    phone: str
    region: str
    channel: Application.Channel
    verification: Application.Verification
    status: Application.Status
    created_at: datetime


@staff_router.get("/applications", response=list[ApplicationOut])
@paginate
def list_applications(request, status: Application.Status | None = None):
    applications = Application.objects.order_by("created_at", "id")
    return applications.filter(status=status) if status else applications
