from pathlib import Path

import environ
from celery.schedules import crontab
from django.core.exceptions import ImproperlyConfigured

BASE_DIR = Path(__file__).resolve().parent.parent
env = environ.Env()

DEV_SECRET_KEY = "dev-only-secret-key"

DEBUG = env.bool("DEBUG", False)
SECRET_KEY = env("SECRET_KEY", default=DEV_SECRET_KEY)
if not DEBUG and SECRET_KEY == DEV_SECRET_KEY:
    raise ImproperlyConfigured("DEBUG=False bo'lganda SECRET_KEY ni almashtiring")

ALLOWED_HOSTS = env.list("ALLOWED_HOSTS", default=["localhost"])
CSRF_TRUSTED_ORIGINS = env.list("CSRF_TRUSTED_ORIGINS", default=[])

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "django.contrib.postgres",
    "modules.core",
    "modules.identity",
    "modules.audit",
    "modules.notifications",
    "modules.catalog",
    "modules.loyalty",
    "modules.rewards",
    "modules.crm",
    "modules.promo",
    "modules.leaderboard",
    "modules.applications",
    "modules.backoffice",
]

MIDDLEWARE = [
    "modules.core.request.ClientIPMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ]
        },
    }
]

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "HOST": env("POSTGRES_HOST", default="localhost"),
        "PORT": env.int("POSTGRES_PORT", 5432),
        "NAME": env("POSTGRES_DB", default="ironex"),
        "USER": env("POSTGRES_USER", default="ironex"),
        "PASSWORD": env("POSTGRES_PASSWORD", default="ironex"),
        # runserver har so'rovga yangi thread ochadi: ulanish yopilmasa, bazadagi 100 ta joy to'ladi
        "CONN_MAX_AGE": 0 if DEBUG else 60,
    }
}
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.redis.RedisCache",
        "LOCATION": env("CACHE_URL", default="redis://localhost:6379/1"),
        "TIMEOUT": 300,
        # Redis javob bermay qolsa, so'rov osilib turmasin
        "OPTIONS": {"socket_connect_timeout": 2, "socket_timeout": 2},
    }
}

AUTH_USER_MODEL = "identity.User"
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = "Lax"
SESSION_COOKIE_SECURE = not DEBUG
CSRF_COOKIE_SECURE = not DEBUG

# Bazada UTC, ko'rsatishda Toshkent vaqti
USE_TZ = True
TIME_ZONE = "Asia/Tashkent"
LANGUAGE_CODE = "uz"

STATIC_URL = "static/"
MEDIA_ROOT = BASE_DIR / "media"
# /api ostida: proxy uni qo'shimcha sozlamasiz Django ga yo'naltiradi
MEDIA_URL = "/api/media/"

CELERY_BROKER_URL = env("CELERY_BROKER_URL", default="redis://localhost:6379/0")
CELERY_TASK_IGNORE_RESULT = True
CELERY_TIMEZONE = TIME_ZONE
CELERY_BROKER_CONNECTION_RETRY_ON_STARTUP = True
CELERY_BEAT_SCHEDULE = {
    "dispatch-outbox": {
        "task": "modules.notifications.tasks.dispatch_outbox",
        "schedule": 5.0,
        # Worker to'xtab qolsa, eskirgan ishga tushirishlar navbatda yig'ilmasin
        "options": {"expires": 5},
    },
    "release-stale-claims": {
        "task": "modules.applications.tasks.release_stale_claims",
        "schedule": 60.0,
        "options": {"expires": 60},
    },
    "clean-login-codes": {
        "task": "modules.identity.tasks.clean_login_codes",
        "schedule": 300.0,
        "options": {"expires": 300},
    },
    "freeze-leaderboard": {
        "task": "modules.leaderboard.tasks.freeze_last_month",
        "schedule": crontab(hour=0, minute=5),
    },
    # Kuniga bir marta yetadi, lekin kechasi o'chiq turgan kompyuterda ham bajarilsin
    "drop-levels": {
        "task": "modules.loyalty.tasks.drop_levels",
        "schedule": crontab(minute=10),
    },
    "check-wallets": {
        "task": "modules.loyalty.tasks.check_wallets",
        "schedule": crontab(hour=3, minute=30),
    },
    "cleanup": {
        "task": "modules.core.tasks.cleanup",
        "schedule": crontab(hour=4, minute=0),
    },
    "leaderboard-overtaken": {
        "task": "modules.leaderboard.tasks.send_overtaken",
        "schedule": crontab(hour=10, minute=0),
    },
    "leaderboard-weekly": {
        "task": "modules.leaderboard.tasks.send_weekly_progress",
        "schedule": crontab(hour=10, minute=5, day_of_week="monday"),
    },
}

# Usta kirishi: SMS ni telefondagi OTP Sender yuboradi, u kelmasa Telegram bot (docs 3.4)
GATEWAY_KEY = env("GATEWAY_KEY", default="")
TELEGRAM_BOT_TOKEN = env("TELEGRAM_BOT_TOKEN", default="")
if GATEWAY_KEY and len(GATEWAY_KEY) < 32:
    raise ImproperlyConfigured("GATEWAY_KEY kamida 32 belgi bo'lsin")
# Yoqilsa, autentifikator ulamagan xodim adminkadan foydalana olmaydi
STAFF_TOTP_REQUIRED = env.bool("STAFF_TOTP_REQUIRED", not DEBUG)
# Bo'sh lokal bazaga namuna ma'lumot yoziladi (seed_demo --auto)
DEMO_DATA = env.bool("DEMO_DATA", False)
DEV_ADMIN_PHONE = env("DEV_ADMIN_PHONE", default="")
DEV_ADMIN_PASSWORD = env("DEV_ADMIN_PASSWORD", default="")

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {"console": {"class": "logging.StreamHandler"}},
    "root": {"handlers": ["console"], "level": "INFO"},
}
