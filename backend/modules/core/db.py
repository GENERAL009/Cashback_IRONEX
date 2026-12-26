from contextlib import contextmanager

from django.db import IntegrityError, migrations, transaction
from psycopg.errors import UniqueViolation

from .errors import AppError


def append_only(table: str) -> migrations.RunSQL:
    """Jadvalga faqat qo'shishga ruxsat beradi: UPDATE va DELETE bazaning o'zida to'xtaydi."""
    return migrations.RunSQL(
        sql=f"""
            CREATE FUNCTION {table}_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
            BEGIN
                RAISE EXCEPTION '{table}: yozuvni ozgartirib yoki ochirib bolmaydi';
            END $$;
            CREATE TRIGGER {table}_append_only BEFORE UPDATE OR DELETE ON {table}
                FOR EACH ROW EXECUTE FUNCTION {table}_append_only();
        """,
        reverse_sql=f"""
            DROP TRIGGER {table}_append_only ON {table};
            DROP FUNCTION {table}_append_only();
        """,
    )


@contextmanager
def unique_or(code: str, message: str):
    """Takroriy qiymatni bazadagi cheklov ushlaydi, foydalanuvchi esa 409 ko'radi.

    Avval `exists()` bilan tekshirish yetarli emas: ikki parallel so'rov ikkalasi ham "yo'q"
    javobini olib, keyin birga yozishi mumkin.
    """
    try:
        with transaction.atomic():
            yield
    except IntegrityError as error:
        if isinstance(error.__cause__, UniqueViolation):
            raise AppError(code, message) from None
        raise
