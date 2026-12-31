"""Events from before this site: only a name, a date and the drives that hold them."""
from app.models.old_event import OldEventForm
from app.services.cards import add_drives
from app.services.events import saving


def add_old_event(event: OldEventForm) -> None:
    with saving() as connection:
        event_id, = connection.execute(
            "insert into team.events (name, is_old, starts_on, ends_on) values (%(name)s, true, %(date)s, %(date)s) returning id",
            event.model_dump(),
        ).fetchone()
        add_drives(connection, event_id, event.drive_ids)
