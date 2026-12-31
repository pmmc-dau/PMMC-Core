"""Deleted things stay hidden for 30 days, so they can be restored. After that they are erased for good."""
from fastapi import HTTPException
from psycopg import Connection
from psycopg.rows import class_row

from app.core import database
from app.models.deleted import Deleted, Kind
from app.services.events import PROBLEMS, hold_events, lock_event, saving

KEPT = "deleted_at > now() - interval '30 days'"
OLD = "deleted_at <= now() - interval '30 days'"
FOLDER_NAME = "concat_ws(', ', coalesce(camera.name, 'Videos'), nullif(label, ''))"

# Only what was deleted on its own: the events of a deleted fest, or the parts of a deleted folder, come back with it.
DELETED = f"""
    select 'event' as kind, events.id, events.name,
        case when events.is_old then 'Old event' else 'Event' end as what,
        null as event, events.deleted_at
    from team.events left join team.events fest on fest.id = events.parent_event_id
    where events.{KEPT} and fest.deleted_at is distinct from events.deleted_at
    union all
    select 'folder', folders.id, {FOLDER_NAME}, 'Folder', events.name, folders.deleted_at
    from team.folders
    join team.events on events.id = event_id and events.deleted_at is null
    left join team.equipment camera on camera.id = camera_id
    where folders.{KEPT}
    union all
    select 'part', parts.id, concat_ws(', ', {FOLDER_NAME},
        'part ' || (select count(*) from team.parts other where other.folder_id = parts.folder_id and other.id <= parts.id),
        nullif(description, '')), 'Part', events.name, parts.deleted_at
    from team.parts
    join team.folders on folders.id = folder_id and folders.deleted_at is null
    join team.events on events.id = event_id and events.deleted_at is null
    left join team.equipment camera on camera.id = camera_id
    where parts.{KEPT}
    union all
    select 'equipment', id, name, type, null, deleted_at from team.equipment where {KEPT}
    order by deleted_at desc, kind, id
"""

# A fest stays while an event in it does.
GONE_EVENTS = f"""
    select id from team.events gone where {OLD}
        and not exists (select from team.events where parent_event_id = gone.id and ({OLD}) is not true)
"""
GONE_FOLDERS = f"select id from team.folders where {OLD} or event_id in ({GONE_EVENTS})"
ERASE = (
    f"delete from team.event_coverage where event_id in ({GONE_EVENTS})",
    f"delete from team.event_cards where event_id in ({GONE_EVENTS})",
    f"delete from team.event_drives where event_id in ({GONE_EVENTS})",
    f"delete from team.parts where {OLD} or folder_id in ({GONE_FOLDERS})",
    f"delete from team.folders where id in ({GONE_FOLDERS})",
    f"delete from team.events where id in ({GONE_EVENTS})",
    f"delete from team.equipment_places where equipment_id in (select id from team.equipment where {OLD})",
    # Equipment that a kept folder or event points to stays hidden instead, so they still show its name.
    f"""
    delete from team.equipment where {OLD}
        and not exists (select from team.folders where camera_id = equipment.id)
        and not exists (select from team.event_cards where sd_card_id = equipment.id)
        and not exists (select from team.event_drives where drive_id = equipment.id)
        and not exists (select from team.equipment_places where inside_id = equipment.id)
    """,
)

RESTORE = {
    # A fest brings back the events deleted with it, not those deleted before.
    "event": f"""
        with target as (select id, deleted_at from team.events where id = %(id)s and {KEPT})
        update team.events set deleted_at = null from target
        where target.id in (events.id, events.parent_event_id) and events.deleted_at = target.deleted_at
        returning target.id
    """,
    "folder": f"""
        update team.folders set deleted_at = null
        where id = %(id)s and {KEPT} and event_id in (select id from team.events where deleted_at is null)
        returning id
    """,
    "part": f"""
        update team.parts set deleted_at = null
        where id = %(id)s and {KEPT} and folder_id in (
            select folders.id from team.folders join team.events on events.id = event_id
            where folders.deleted_at is null and events.deleted_at is null
        )
        returning id
    """,
    # It is where it was left when deleted: In storage (see remove_item).
    "equipment": f"""
        update team.equipment set deleted_at = null, name = coalesce(%(name)s, name)
        where id = %(id)s and {KEPT}
        returning id
    """,
}


OTHER_DAYS = "The event it is inside is on other days now. Change that one first"
RESTORE_PROBLEMS = PROBLEMS | {
    "event_within_its_fest": OTHER_DAYS,
    "fest_includes_its_events": OTHER_DAYS,  # the same, seen from the other event (see hold_events)
    "same_folder_twice": "This folder is there again. Remove that one first",
}


def find_deleted() -> list[Deleted]:
    """What can still be restored, newest first. Anything older is erased for good first."""
    with database.pool.connection() as connection:
        connection.execute(";".join((database.LIMITS, *ERASE)))  # one trip; statements sent together run all or none
        return connection.cursor(row_factory=class_row(Deleted)).execute(DELETED).fetchall()


def restore(kind: Kind, item_id: int, name: str | None) -> None:
    """A new name is only for equipment whose name was given to another item meanwhile."""
    with saving(RESTORE_PROBLEMS) as connection:
        if kind == "event":
            check_fest(connection, item_id)
            check_cards(connection, item_id)
            check_drives(connection, item_id)
        if kind == "folder":
            check_event(connection, item_id)
        if not connection.execute(RESTORE[kind], {"id": item_id, "name": name}).fetchone():
            raise HTTPException(404, "Can't restore this. Someone may have restored it already, or it was erased")


def check_fest(connection: Connection, event_id: int) -> None:
    fest = connection.execute(
        "select fest.id, fest.deleted_at from team.events join team.events fest on fest.id = events.parent_event_id"
        f" where events.id = %s and events.{KEPT}",
        [event_id],
    ).fetchone()
    if not fest:
        return
    if fest[1]:
        raise HTTPException(422, "The event it is inside was deleted. Restore that one first")
    hold_events(connection, fest[0])  # it may have become an ordinary event since


def check_event(connection: Connection, folder_id: int) -> None:
    """An event that got events inside meanwhile doesn't show folders."""
    folder = connection.execute(
        "select event_id from team.folders join team.events on events.id = event_id"
        f" where folders.id = %s and folders.{KEPT} and events.deleted_at is null",
        [folder_id],
    ).fetchone()
    if folder:
        lock_event(connection, folder[0], to_add=True)


def check_cards(connection: Connection, event_id: int) -> None:
    """Its photos would be on a card the site no longer shows, and the card could be formatted by mistake."""
    count, names = connection.execute(
        """
        select count(distinct card.id), string_agg(distinct card.name, ' and ')
        from team.events target
        join team.events on target.id in (events.id, events.parent_event_id) and events.deleted_at = target.deleted_at
        join team.event_cards on event_id = events.id
        join team.equipment card on card.id = sd_card_id and card.deleted_at is not null
        where target.id = %s
        """,
        [event_id],
    ).fetchone()
    if count:
        raise gone(f"still on {names}", count)


def check_drives(connection: Connection, event_id: int) -> None:
    """Nobody could find its photos. A drive that can't be restored any more doesn't count, or the event never could be."""
    count, names = connection.execute(
        f"""
        select count(distinct drive.id), string_agg(distinct drive.name, ' and ')
        from team.events target
        join team.events on target.id in (events.id, events.parent_event_id) and events.deleted_at = target.deleted_at
        join team.event_drives on event_id = events.id
        join team.equipment drive on drive.id = drive_id and drive.{KEPT}
        where target.id = %s and not exists (
            select from team.event_drives left_over join team.equipment on equipment.id = left_over.drive_id
            where left_over.event_id = events.id and equipment.deleted_at is null
        )
        """,
        [event_id],
    ).fetchone()
    if count:
        raise gone(f"on {names}", count)


def gone(where: str, count: int) -> HTTPException:
    was, it = ("was", "it") if count == 1 else ("were", "them")
    return HTTPException(422, f"Its photos are {where}, which {was} deleted. Restore {it} first")
