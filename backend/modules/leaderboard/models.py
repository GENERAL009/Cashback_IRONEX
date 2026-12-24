from django.db import models

from modules.core.models import BaseModel


class LeaderboardSnapshot(BaseModel):
    """Yopilgan oy natijasi. Joriy oy BallEntry dan hisoblanadi."""

    period = models.DateField(help_text="Oyning birinchi kuni")
    usta = models.ForeignKey("crm.Usta", on_delete=models.PROTECT, related_name="ranks")
    rank = models.PositiveIntegerField()
    ball = models.IntegerField()

    class Meta:
        ordering = ["period", "rank"]
        constraints = [
            models.UniqueConstraint(fields=["period", "usta"], name="leaderboard_usta_once"),
        ]
