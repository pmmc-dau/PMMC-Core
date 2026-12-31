"""Which SD cards still hold an event, and which drives it is on."""
from fastapi import HTTPException
from psycopg import Connection
from psycopg.rows import class_row

from app.core import database
from app.models.card import CardOrDrive
from app.services.events import PROBLEMS, lock_event, saving


def find_cards_and_drives() -> list[CardOrDrive]:
    """Every card and drive, with the events on it, also old ones. The oldest event comes first."""
    with database.pool.connection() as connection:
        return connection.cursor(row_factory=class_row(CardOrDrive)).execute(
            """
            with stored as (
                select event_id, sd_card_id as equipment_id from team.event_cards
                union all
                select event_id, drive_id from team.event_drives
            )
            select id, name, type, array(
                select json_build_object(
                    'id', events.id, 'name', events.name, 'starts_on', events.starts_on, 'ends_on', events.ends_on,
                    'is_old', events.is_old,
                    'fest', case when fest.id is not null then json_build_object('name', fest.name, 'starts_on', fest.starts_on) end
                )
                from stored
                join team.events on events.id = event_id
                left join team.events fest on fest.id = events.parent_event_id
                where equipment_id = equipment.id and events.deleted_at is null
                order by events.starts_on, events.id
            ) as events
            from team.equipment
            where type in ('SD card', 'Drive') and deleted_at is null
            order by lower(name)
            """
        ).fetchall()


def add_card(event_id: int, card_id: int) -> None:
    """A card can hold several events, so one that is already in use is allowed."""
    with saving() as connection:
        lock_event(connection, event_id, to_add=True)
        check_there(connection, "SD card", [card_id])
        connection.execute(
            "insert into team.event_cards (event_id, sd_card_id) values (%s, %s) on conflict do nothing",
            [event_id, card_id],
        )


def remove_card(event_id: int, card_id: int) -> None:
    with saving() as connection:
        lock_event(connection, event_id)
        connection.execute("delete from team.event_cards where event_id = %s and sd_card_id = %s", [event_id, card_id])


def transfer_card(event_id: int, card_id: int, drive_ids: list[int]) -> list[int]:
    """Adds the drives and frees the card, both or neither. Returns the drives the event was not on before."""
    if not drive_ids:
        raise HTTPException(422, "Choose the drive it is on now")
    with saving() as connection:
        lock_event(connection, event_id)
        freed = connection.execute(
            "delete from team.event_cards where event_id = %s and sd_card_id = %s", [event_id, card_id]
        ).rowcount
        if not freed:
            raise HTTPException(409, "This card no longer holds the event. Someone may have transferred it already")
        return add_drives(connection, event_id, drive_ids)


def add_drive(event_id: int, drive_id: int) -> None:
    with saving() as connection:
        lock_event(connection, event_id, to_add=True)
        add_drives(connection, event_id, [drive_id])


def remove_drive(event_id: int, drive_id: int) -> None:
    with saving() as connection:
        lock_event(connection, event_id)
        connection.execute("delete from team.event_drives where event_id = %s and drive_id = %s", [event_id, drive_id])


def add_drives(connection: Connection, event_id: int, drive_ids: list[int]) -> list[int]:
    check_there(connection, "Drive", drive_ids)
    added = connection.execute(
        "insert into team.event_drives (event_id, drive_id) select %s, unnest(%s::bigint[])"
        " on conflict do nothing returning drive_id",
        [event_id, drive_ids],
    )
    return [drive_id for (drive_id,) in added]


def move_events(drive_id: int, to_id: int, event_ids: list[int]) -> None:
    """These events were copied to the second drive. One that is not on the first drive any more is left out."""
    if drive_id == to_id:
        raise HTTPException(422, "Choose another drive")
    with saving() as connection:
        check_there(connection, "Drive", [drive_id, to_id])
        connection.execute(
            """
            with moved as (
                delete from team.event_drives where drive_id = %s and event_id = any(%s::bigint[]) returning event_id
            )
            insert into team.event_drives (event_id, drive_id) select event_id, %s from moved on conflict do nothing
            """,
            [drive_id, event_ids, to_id],
        )


def check_there(connection: Connection, type: str, ids: list[int]) -> None:
    """Refuses deleted ones. Locked, so nobody deletes one until this is saved (see remove_item)."""
    found = connection.execute(
        "select 1 from team.equipment where type = %s and id = any(%s::bigint[]) and deleted_at is null for share", [type, ids]
    ).fetchall()
    if len(found) != len(set(ids)):
        raise HTTPException(422, PROBLEMS["must_be_a_drive" if type == "Drive" else "must_be_an_sd_card"])
