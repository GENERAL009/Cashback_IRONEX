import re

from django.core.validators import RegexValidator

validate_phone = RegexValidator(r"^\+998\d{9}$", "Telefon +998XXXXXXXXX ko'rinishida bo'lsin")


def normalize_phone(raw: str) -> str:
    """'90 123-45-67' yoki '998901234567' ni '+998901234567' ga keltiradi."""
    digits = re.sub(r"\D", "", raw)
    if len(digits) == 9:
        digits = "998" + digits
    phone = "+" + digits
    validate_phone(phone)
    return phone
