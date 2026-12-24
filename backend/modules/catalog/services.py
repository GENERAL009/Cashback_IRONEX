from django.db import transaction

from modules.audit.services import record
from modules.core.errors import AppError

from .models import MediaAsset, ProductCategory

MAX_IMAGE_BYTES = 5 * 1024 * 1024


def _image_extension(head: bytes) -> str | None:
    """Turini fayl nomi emas, mazmuni bo'yicha aniqlaydi. SVG olinmaydi: ichida skript bo'ladi."""
    if head.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if head.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if head[:4] == b"RIFF" and head[8:12] == b"WEBP":
        return "webp"
    return None


def save_image(*, actor, file) -> MediaAsset:
    if file.size > MAX_IMAGE_BYTES:
        raise AppError("file_too_large", "Rasm 5 MB dan oshmasin", 422)
    extension = _image_extension(file.read(12))
    file.seek(0)
    if extension is None:
        raise AppError("invalid_image", "Faqat JPG, PNG yoki WEBP rasm yuklang", 422)
    asset = MediaAsset(meta={"size": file.size, "uploaded_by": str(actor.pk)})
    asset.file.save(f"{asset.pk}.{extension}", file)
    return asset


@transaction.atomic
def save_category(*, actor, category: ProductCategory | None, changes: dict) -> ProductCategory:
    created = category is None
    category = category or ProductCategory()
    before = None if created else {"code": category.code, "name": category.name}
    for field, value in changes.items():
        setattr(category, field, value)
    if ProductCategory.objects.filter(code=category.code).exclude(pk=category.pk).exists():
        raise AppError("category_exists", "Bu kodli mahsulot turi bor")
    category.save()
    after = {"code": category.code, "name": category.name}
    action = "category.created" if created else "category.updated"
    record(actor=actor, action=action, obj=category, before=before, after=after)
    return category
