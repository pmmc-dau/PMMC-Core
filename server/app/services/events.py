from contextlib import contextmanager
from datetime import date

from fastapi import HTTPException
from psycopg import Connection
from psycopg.errors import DeadlockDetected, IntegrityError, LockNotAvailable, QueryCanceled
from psycopg.rows import class_row, dict_row

from app.core import database
from app.models.event import CoveringChange, Event, EventChange, EventForm
from app.services.coverage import add_covering, save_covering

EVENTS = """
    select id, name, venue, is_fest, parent_event_id, starts_on, ends_on, start_time, end_time, mailed_at,
        array(
            select json_build_object('id', members.id, 'name', members.name)
            from team.event_coverage join team.members on members.id = member_id
            where event_id = events.id order by members.name
        ) as covering
    from team.events
    where deleted_at is null and not is_old
"""

NOT_IN_FEST = "The event it is inside is not on this day. It may have been changed or deleted"

# The database checks these rules (see migrations). Here is what to tell the person.
PROBLEMS = {
    "events_name_check": "Add a name",
    "events_venue_check": "Add a venue",
    "dates_in_order": "The last day is before the first day",
    "one_day_event_has_a_start_time": "Add a start time",
    "end_time_needs_a_start_time": "Add a start time",
    "no_fest_inside_a_fest": "An event with events inside can't go inside another one",
    "events_parent_event_id_fkey": NOT_IN_FEST,
    "event_within_its_fest": NOT_IN_FEST,
    "fest_includes_its_events": "Some of its events are outside these dates",
    "must_be_an_sd_card": "Can't find this SD card",
    "must_be_a_drive": "Can't find this drive",
    "must_be_a_camera": "Can't find this camera",
    "videos_have_no_label": "The Videos folder has no label",
    "same_folder_twice": "This folder is already there. To add a second one for the same camera, give it a label",
    "started_work_has_someone": "Choose who does this work first",
    "equipment_name_check": "Add a name",
    "named_item_is_one": "Add one at a time: each camera, SD card, drive and bag has its own name",
    "holder_has_a_type": "Can't find this bag or drive",
    "with_a_person_or_inside": "Choose a person or a bag, not both",
    "only_bags_and_drives_hold": "Only a bag or a drive's case can hold other items",
    "no_bag_in_a_bag": "A bag can't go inside another bag",
    "drive_case_holds_sd_cards": "A drive's case holds only SD cards",
    "members_name_check": "Add a name",
    "name_used_twice": "Another item of this type has this name. Choose another name",
    "members_email_check": "Check the student ID",
    "members_email_key": "This student ID is already on the team. If they left, bring them back under Past members",
}


def find_events(start: date, end: date | None) -> list[Event]:
    """Events with at least one day from start to end, and the fests they are in."""
    with database.pool.connection() as connection:
        return connection.cursor(row_factory=class_row(Event)).execute(
            EVENTS + "and ends_on >= %s and starts_on <= coalesce(%s, 'infinity'::date)"
            " order by starts_on, start_time nulls first, id",
            [start, end],
        ).fetchall()


def find_event(event_id: int) -> Event:
    with database.pool.connection() as connection:
        event = connection.cursor(row_factory=class_row(Event)).execute(EVENTS + "and id = %s", [event_id]).fetchone()
    if not event:
        raise not_found()
    return event


def add_event(event: EventForm) -> Event:
    with saving() as connection:
        hold_events(connection, event.parent_event_id)
        row = connection.execute(
            """
            insert into team.events
                (name, venue, parent_event_id, starts_on, ends_on, start_time, end_time)
            values (%(name)s, %(venue)s, %(parent_event_id)s,
                %(starts_on)s, %(ends_on)s, %(start_time)s, %(end_time)s)
            returning id
            """,
            event.model_dump(),
        ).fetchone()
        if row is None:
            raise RuntimeError("Creating the event did not return an id")
        event_id, = row
        add_covering(connection, event_id, event.covering or [])
    return find_event(event_id)


def change_event(event_id: int, event: EventChange) -> Event:
    """Saves what was sent and keeps the rest. A fest moved to new dates takes its events along."""
    with saving() as connection:
        before = connection.cursor(row_factory=dict_row).execute(
            "select name, venue, is_fest, parent_event_id, starts_on, ends_on, start_time, end_time"
            " from team.events where id = %s and deleted_at is null and not is_old for update",
            [event_id],
        ).fetchone()
        if not before:
            raise not_found()
        after = before | event.model_dump(exclude_unset=True)
        if before["is_fest"]:
            check_length(after["starts_on"], after["ends_on"])
        if after["parent_event_id"] != before["parent_event_id"]:
            hold_events(connection, after["parent_event_id"])
        connection.execute(
            """
            update team.events set name = %(name)s, venue = %(venue)s, parent_event_id = %(parent_event_id)s,
                starts_on = %(starts_on)s, ends_on = %(ends_on)s,
                start_time = %(start_time)s, end_time = %(end_time)s
            where id = %(id)s
            """,
            after | {"id": event_id},
        )
        days = (after["starts_on"] - before["starts_on"]).days
        # Both dates moved equally: the fest moved. Otherwise it got longer or shorter, and its events move only if
        # they no longer fit.
        if days:
            connection.execute(
                """
                update team.events set starts_on = starts_on + %(days)s::int, ends_on = ends_on + %(days)s::int
                where parent_event_id = %(id)s and (%(all_moved)s or exists (
                    select from team.events inside where inside.parent_event_id = %(id)s and inside.deleted_at is null
                        and (inside.starts_on < %(starts_on)s or inside.ends_on > %(ends_on)s)
                ))
                """,
                after | {"days": days, "id": event_id, "all_moved": days == (after["ends_on"] - before["ends_on"]).days},
            )
        if before["parent_event_id"] != after["parent_event_id"]:
            stop_holding(connection, before["parent_event_id"])
        stop_holding(connection, event_id)
        if event.covering is not None:
            lock_event(connection, event_id, to_add=True)
            save_covering(connection, event_id, event.covering)
    return find_event(event_id)


def change_covering(event_id: int, change: CoveringChange) -> Event:
    with saving() as connection:
        lock_event(connection, event_id, to_add=True)
        save_covering(connection, event_id, change)
    return find_event(event_id)


def delete_event(event_id: int) -> None:
    """Hides an event, and the events inside it if it is a fest. Nothing is erased."""
    with saving() as connection:
        # Locked first: this waits for an event being added to the fest, and the update below then finds that one too.
        found = connection.execute(
            "select parent_event_id from team.events where id = %s and deleted_at is null for update", [event_id]
        ).fetchone()
        if not found:
            raise not_found()
        connection.execute(
            "update team.events set deleted_at = now() where %s in (id, parent_event_id) and deleted_at is null",
            [event_id],
        )
        stop_holding(connection, found[0])


def hold_events(connection: Connection, event_id: int | None) -> None:
    """An event becomes a fest when its first event goes inside. Its events are then covered one by one, so its own
    covering ends. Its page no longer shows folders, cards and drives, so it may not have any."""
    event = connection.execute(
        """
        select starts_on, ends_on, exists (select from team.folders where event_id = events.id and deleted_at is null)
            or exists (select from team.event_cards where event_id = events.id)
            or exists (select from team.event_drives where event_id = events.id)
        from team.events
        where id = %s and deleted_at is null and not is_old and not is_fest and parent_event_id is null for update
        """,
        [event_id],
    ).fetchone()
    if not event:
        return  # it has events already, or it can't have any: then the database refuses the new one
    starts_on, ends_on, has_data = event
    check_length(starts_on, ends_on)
    if has_data:
        raise HTTPException(422, "The other event has its own folders, SD cards or drives, so no event can go inside it")
    connection.execute("update team.events set is_fest = true where id = %s", [event_id])
    connection.execute("delete from team.event_coverage where event_id = %s", [event_id])


def stop_holding(connection: Connection, event_id: int | None) -> None:
    """An event whose last inside event is gone is an ordinary one again, so it can have covering and folders."""
    # Locked first: when two people take out the last two, the second one sees that the first is gone.
    connection.execute("select from team.events where id = %s for update", [event_id])
    # On one day without a start time it stays as it is until someone adds the time: an ordinary event needs one.
    connection.execute(
        """
        update team.events set is_fest = false
        where id = %s and is_fest and (ends_on > starts_on or start_time is not null)
            and not exists (select from team.events inside where inside.parent_event_id = events.id and inside.deleted_at is null)
        """,
        [event_id],
    )


def check_length(starts_on: date, ends_on: date) -> None:
    """A page shows every day of a fest."""
    if (ends_on - starts_on).days >= 60:
        raise HTTPException(422, "An event with events inside can last at most 60 days")


def lock_event(connection: Connection, event_id: int, to_add: bool = False) -> None:
    """Nobody else can change or delete the event until this is saved. An old event cannot be changed.
    to_add: for covering, folders, cards and drives, which an event with events inside doesn't show."""
    found = connection.execute(
        "select is_fest from team.events where id = %s and deleted_at is null and not is_old for update", [event_id]
    ).fetchone()
    if not found:
        raise not_found()
    if to_add and found[0]:
        raise HTTPException(422, "This event has events inside it now. Choose one of those")


@contextmanager
def saving(problems: dict[str, str] = PROBLEMS):
    """Saves all the changes inside it or none, and explains a refusal by the database."""
    try:
        with database.pool.connection() as connection:  # commits at the end, or undoes everything after a problem
            connection.execute(f"begin; {database.LIMITS}")  # one trip
            yield connection
    except IntegrityError as problem:
        raise HTTPException(422, problems[problem.diag.constraint_name])
    except (DeadlockDetected, LockNotAvailable, QueryCanceled):  # the last two: it waited too long (see LIMITS)
        raise HTTPException(409, "Someone changed this at the same moment. Try again")


def not_found() -> HTTPException:
    return HTTPException(404, "Can't find this event. It may have been deleted")
