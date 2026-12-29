from django.db import transaction

from modules.audit.services import record
from modules.core.db import unique_or
from modules.core.errors import AppError

from .models import MediaAsset, ProductCategory

MAX_IMAGE_BYTES = 5 * 1024 * 1024
MAX_VIDEO_BYTES = 50 * 1024 * 1024
# HEIC va AVIF rasm, M4A ovoz ham MP4 kabi "ftyp" bilan boshlanadi
NOT_VIDEO_BRANDS = (b"heic", b"heix", b"hevc", b"mif1", b"msf1", b"avif", b"avis", b"M4A ")


def _image_extension(head: bytes) -> str | None:
    """Turini fayl nomi emas, mazmuni bo'yicha aniqlaydi. SVG olinmaydi: ichida skript bo'ladi."""
    if head.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if head.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if head[:4] == b"RIFF" and head[8:12] == b"WEBP":
        return "webp"
    return None


def _video_extension(head: bytes) -> str | None:
    if head[4:8] == b"ftyp" and head[8:12] not in NOT_VIDEO_BRANDS:
        return "mov" if head[8:12] == b"qt  " else "mp4"
    if head.startswith(b"\x1a\x45\xdf\xa3"):
        return "webm"
    return None


def _read_head(file) -> bytes:
    head = file.read(12)
    file.seek(0)
    return head


def _save_asset(file, extension: str, kind: str, uploaded_by: str | None) -> MediaAsset:
    asset = MediaAsset(kind=kind, meta={"size": file.size, "uploaded_by": uploaded_by})
    asset.file.save(f"{asset.pk}.{extension}", file)
    return asset


def save_image(*, actor, file) -> MediaAsset:
    if file.size > MAX_IMAGE_BYTES:
        raise AppError("file_too_large", "Rasm 5 MB dan oshmasin", 422)
    extension = _image_extension(_read_head(file))
    if extension is None:
        raise AppError("invalid_image", "Faqat JPG, PNG yoki WEBP rasm yuklang", 422)
    uploaded_by = str(actor.pk) if actor else None
    return _save_asset(file, extension, MediaAsset.Kind.IMAGE, uploaded_by)


def check_public_media(file) -> None:
    """Saqlamasdan tekshiradi: ariza topilmaganda ham javob bir xil bo'lishi uchun."""
    head = _read_head(file)
    if _video_extension(head):
        if file.size > MAX_VIDEO_BYTES:
            raise AppError("file_too_large", "Video 50 MB dan oshmasin", 422)
    elif not _image_extension(head):
        raise AppError("invalid_media", "Faqat rasm (JPG, PNG, WEBP) yoki video yuklang", 422)
    elif file.size > MAX_IMAGE_BYTES:
        raise AppError("file_too_large", "Rasm 5 MB dan oshmasin", 422)


def save_public_media(file) -> MediaAsset:
    """Kirmagan odam yuborgan rasm yoki video."""
    check_public_media(file)
    extension = _video_extension(_read_head(file))
    if extension:
        return _save_asset(file, extension, MediaAsset.Kind.VIDEO, None)
    return save_image(actor=None, file=file)


def _category_snapshot(category: ProductCategory) -> dict:
    return {field: getattr(category, field) for field in ("code", "name", "cashback_bps")}


@transaction.atomic
def save_category(*, actor, category: ProductCategory | None, changes: dict) -> ProductCategory:
    created = category is None
    category = category or ProductCategory()
    before = None if created else _category_snapshot(category)
    for field, value in changes.items():
        setattr(category, field, value)
    with unique_or("category_exists", "Bu kodli mahsulot turi bor"):
        category.save()
    after = _category_snapshot(category)
    if before == after:
        return category
    action = "category.created" if created else "category.updated"
    record(actor=actor, action=action, obj=category, before=before, after=after)
    return category


@transaction.atomic
def save_categories(*, actor, rows: list[dict]) -> None:
    """Jadval bitta tugma bilan: xato bo'lsa hech biri saqlanmaydi."""
    # no_key: zakaz yozish ham shu qatorlarga ishora qiladi, u kutib qolmasin
    locked = ProductCategory.objects.select_for_update(no_key=True).order_by("pk")
    categories = {category.pk: category for category in locked}
    for row in rows:
        category = categories.get(row["id"])
        if category is None:
            raise AppError("not_found", "Topilmadi", 404)
        changes = {"name": row["name"], "cashback_bps": row["cashback_bps"]}
        save_category(actor=actor, category=category, changes=changes)
