from uuid import UUID

from ninja import Router, Schema

from modules.identity.permissions import staff_only, usta_only

from . import services

usta_router = Router(auth=usta_only)
staff_router = Router(auth=staff_only)


class LevelOut(Schema):
    id: UUID
    name: str
    min_ball: int
    rate_bps: int | None


@usta_router.get("/levels", response=list[LevelOut])
def usta_levels(request):
    return services.list_levels()


@staff_router.get("/levels", response=list[LevelOut])
def staff_levels(request):
    return services.list_levels()
