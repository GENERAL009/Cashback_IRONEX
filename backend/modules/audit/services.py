from modules.core.request import client_ip

from .models import AuditLog


def record(*, actor, action: str, obj, before=None, after=None, ip=None) -> AuditLog:
    """O'zgarish bilan bitta tranzaksiyada chaqiriladi.

    Jurnalda obyekt `audit_label` yoki `__str__` bo'yicha ko'rinadi.
    """
    return AuditLog.objects.create(
        actor=actor,
        action=action,
        object_type=obj._meta.label_lower,
        object_id=str(obj.pk),
        object_label=(getattr(obj, "audit_label", None) or str(obj))[:200],
        before=before,
        after=after,
        ip=ip or client_ip(),
    )
