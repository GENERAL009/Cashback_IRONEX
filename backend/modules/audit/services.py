from .models import AuditLog


def record(*, actor, action: str, obj, before=None, after=None, ip=None) -> AuditLog:
    """O'zgarish bilan bitta tranzaksiyada chaqiriladi."""
    return AuditLog.objects.create(
        actor=actor,
        action=action,
        object_type=obj._meta.label_lower,
        object_id=str(obj.pk),
        before=before,
        after=after,
        ip=ip,
    )
