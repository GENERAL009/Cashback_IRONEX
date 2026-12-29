from typing import Annotated
from uuid import UUID

from django.shortcuts import get_object_or_404
from ninja import File, Router, Schema, UploadedFile
from pydantic import Field, StringConstraints

from modules.core.schemas import Name, file_url
from modules.identity.permissions import admin_only, staff_only

from . import services
from .models import MediaAsset, ProductCategory

staff_router = Router(auth=staff_only)

Slug = Annotated[str, StringConstraints(pattern=r"^[a-z0-9_-]+$", max_length=50)]


class CategoryOut(Schema):
    id: UUID
    code: str
    name: str
    cashback_bps: int = Field(description="Ustaga beriladigan foiz, bazis punkt: 250 = 2,5%")


class CategoryIn(Schema):
    code: Slug
    name: Name


class CategoryPatch(Schema):
    name: Name


class CategoryRowIn(Schema):
    id: UUID
    name: Name
    cashback_bps: int = Field(ge=0, le=10_000)


class CategoriesIn(Schema):
    categories: list[CategoryRowIn] = Field(min_length=1, max_length=200)


class MediaOut(Schema):
    id: UUID
    url: str

    @staticmethod
    def resolve_url(asset: MediaAsset):
        return file_url(asset)


@staff_router.get("/categories", response=list[CategoryOut])
def list_categories(request):
    """Mahsulot turlari: zakaz qatori va foizlar shu ro'yxatga bog'lanadi."""
    return ProductCategory.objects.order_by("created_at")


@staff_router.post("/categories", auth=admin_only, response=CategoryOut)
def create_category(request, data: CategoryIn):
    return services.save_category(actor=request.auth, category=None, changes=data.dict())


@staff_router.put("/categories", auth=admin_only, response=list[CategoryOut])
def update_categories(request, data: CategoriesIn):
    """Nom va foizlar jadvali. Foiz faqat keyingi hisoblarga ta'sir qiladi."""
    services.save_categories(actor=request.auth, rows=data.dict()["categories"])
    return ProductCategory.objects.order_by("created_at")


@staff_router.patch("/categories/{category_id}", auth=admin_only, response=CategoryOut)
def update_category(request, category_id: UUID, data: CategoryPatch):
    category = get_object_or_404(ProductCategory, pk=category_id)
    return services.save_category(actor=request.auth, category=category, changes=data.dict())


@staff_router.post("/media", response=MediaOut)
def upload_image(request, file: File[UploadedFile]):
    """JPG, PNG yoki WEBP, 5 MB gacha. `id` sovg'aning `image_id` siga beriladi."""
    return services.save_image(actor=request.auth, file=file)
