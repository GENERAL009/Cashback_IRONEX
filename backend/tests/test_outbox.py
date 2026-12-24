import pytest

from modules.notifications import services
from modules.notifications.models import OutboxEvent


@pytest.fixture(autouse=True)
def clean_handlers(monkeypatch):
    monkeypatch.setattr(services, "_handlers", {})


def test_event_is_handled_once(db):
    seen = []
    services.on_event("level.reached")(lambda event: seen.append(event.payload))
    services.publish("level.reached", usta_id="1")

    assert services.dispatch_next() is True
    assert services.dispatch_next() is False
    assert seen == [{"usta_id": "1"}]


def test_failed_event_is_kept_for_retry(db):
    services.publish("unknown.event")
    services.dispatch_next()

    event = OutboxEvent.objects.get()
    assert (event.status, event.attempts) == ("pending", 1)
    assert event.next_attempt_at > event.created_at
