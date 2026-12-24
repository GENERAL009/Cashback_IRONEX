from django.db import migrations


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
