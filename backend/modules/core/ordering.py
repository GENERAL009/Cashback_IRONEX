"""Ro'yxatlarni `?ordering=maydon` yoki `?ordering=-maydon` bilan saralash."""

from django.db.models import Case, F, QuerySet, Value, When
from django.db.models.expressions import Combinable


def by_choice(field: str, choices) -> Case:
    """Holatni alifbo emas, modeldagi tartib bo'yicha saralash uchun."""
    whens = [When(**{field: value}, then=Value(i)) for i, value in enumerate(choices.values)]
    return Case(*whens, default=Value(len(whens)))


def sort(queryset: QuerySet, ordering: str, columns: dict[str, Combinable | str] | None = None):
    """`columns`: API nomi boshqacha bo'lgan maydonlar. Teng qatorlar `id` bo'yicha turadi,

    aks holda bitta qator ikki sahifada chiqib qolishi mumkin.
    """
    name = ordering.removeprefix("-")
    column = (columns or {}).get(name, name)
    expression = F(column) if isinstance(column, str) else column
    if ordering.startswith("-"):
        return queryset.order_by(expression.desc(), "-id")
    return queryset.order_by(expression.asc(), "id")
