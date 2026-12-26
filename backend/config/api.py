from django.conf import settings
from django.db import connection
from ninja import NinjaAPI, Schema
from pydantic import Field
from redis.exceptions import RedisError

from modules.applications.api import auth_router as applications_auth
from modules.applications.api import public_router as applications_public
from modules.applications.api import staff_router as applications_staff
from modules.backoffice.api import staff_router as backoffice_staff
from modules.catalog.api import staff_router as catalog_staff
from modules.core.errors import register_error_handlers
from modules.crm.api import public_router as crm_public
from modules.crm.api import staff_router as crm_staff
from modules.crm.api import usta_router as crm_usta
from modules.identity.api import router as auth
from modules.identity.api import staff_router as identity_staff
from modules.identity.api import usta_router as identity_usta
from modules.leaderboard.api import staff_router as leaderboard_staff
from modules.leaderboard.api import usta_router as leaderboard_usta
from modules.loyalty.api import public_router as loyalty_public
from modules.loyalty.api import staff_router as loyalty_staff
from modules.loyalty.api import usta_router as loyalty_usta
from modules.notifications import sms
from modules.promo.api import staff_router as promo_staff
from modules.promo.api import usta_router as promo_usta
from modules.rewards.api import staff_router as rewards_staff
from modules.rewards.api import usta_router as rewards_usta

DESCRIPTION = """
Pul va coin: butun son (so'm). Foiz: bazis punkt, `250` = 2,5%.

- **Kirish:** sessiya cookie. O'zgartiruvchi so'rovda `X-CSRFToken` sarlavhasi kerak,
  qiymatini `GET /auth/csrf` beradi.
- **Ro'yxatlar:** `?limit=20&offset=0`, javob `{"items": [...], "count": 135}`.
- **Idempotency-Key:** coin, spin, promokod va sovg'a so'rovlarida majburiy. Har yangi amalga
  yangi UUID, qayta urinishda o'sha UUID yuboriladi: natija bir marta bajariladi.
- **Xato:** `{"error": {"code": "...", "message": "...", "fields": {}}}`. Dastur `code` ga
  qaraydi, `message` foydalanuvchiga ko'rsatiladi.
"""

api = NinjaAPI(
    title="IRONEX Cashback API",
    version="1.0.0",
    description=DESCRIPTION,
    docs_url="/docs" if settings.DEBUG else None,
    openapi_url="/openapi.json" if settings.DEBUG else None,
)
register_error_handlers(api)


class HealthOut(Schema):
    status: str
    gateway_online: bool = Field(description="SMS yuboradigan telefon ulangan")


@api.get("/health", response=HealthOut, tags=["system"])
def health(request):
    with connection.cursor() as cursor:
        cursor.execute("SELECT 1")
    try:
        gateway_online = sms.is_online()
    except RedisError:
        gateway_online = False
    return {"status": "ok", "gateway_online": gateway_online}


api.add_router("/public", applications_public, tags=["ochiq"])
api.add_router("/public", loyalty_public, tags=["ochiq"])
api.add_router("/public", crm_public, tags=["ochiq"])
api.add_router("/auth", applications_auth, tags=["auth"])
api.add_router("/auth", auth, tags=["auth"])

api.add_router("/usta", crm_usta, tags=["usta: profil"])
api.add_router("/usta", identity_usta, tags=["usta: xabarlar"])
api.add_router("/usta", loyalty_usta, tags=["usta: coin va bosqich"])
api.add_router("/usta", rewards_usta, tags=["usta: sovg'alar"])
api.add_router("/usta", promo_usta, tags=["usta: promokod va ruletka"])
api.add_router("/usta", leaderboard_usta, tags=["usta: reyting"])

api.add_router("/staff", backoffice_staff, tags=["xodim: panel, statistika, sozlamalar"])
api.add_router("/staff", applications_staff, tags=["xodim: invoice"])
api.add_router("/staff", crm_staff, tags=["xodim: usta, so'rov, zakaz"])
api.add_router("/staff", loyalty_staff, tags=["xodim: coin berish"])
api.add_router("/staff", rewards_staff, tags=["xodim: sovg'a va bosqichlar"])
api.add_router("/staff", promo_staff, tags=["xodim: promokod va ruletka"])
api.add_router("/staff", leaderboard_staff, tags=["xodim: reyting"])
api.add_router("/staff", catalog_staff, tags=["xodim: katalog va rasm"])
api.add_router("/staff", identity_staff, tags=["xodim: xodimlar"])
