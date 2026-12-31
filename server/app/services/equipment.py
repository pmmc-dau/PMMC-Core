"""Where each item is. The database checks the rules on bags and drive cases (see migration 008)."""
from fastapi import HTTPException
from psycopg import Connection
from psycopg.rows import class_row

from app.core import database
from app.models.equipment import Item, ItemChange, Move, NewItem
from app.services.events import saving
from app.services.folders import check_active

ONE_OF_A_KIND = ("Camera", "SD card", "Drive", "Bag")  # each has its own name. Other types are counted


def find_equipment() -> list[Item]:
    """Every item and where it is. A bag's contents point to the bag, so moving the bag moves them too."""
    with database.pool.connection() as connection:
        return connection.cursor(row_factory=class_row(Item)).execute(
            """
            select id, name, type, array(
                select json_build_object(
                    'id', places.id, 'quantity', quantity, 'inside_id', inside_id,
                    'member', case when members.id is not null then json_build_object('id', members.id, 'name', members.name) end
                )
                from team.equipment_places places
                left join team.members on members.id = member_id
                where equipment_id = equipment.id
                order by places.id
            ) as places
            from team.equipment
            where deleted_at is null
            order by lower(name)
            """
        ).fetchall()


def add_item(item: NewItem) -> None:
    with saving() as connection:
        check_active(connection, item.member_id)
        # The update only finds identical items of the same type: then the new ones are added to them.
        row = connection.execute(
            """
            insert into team.equipment (name, type) values (%(name)s, %(type)s)
            on conflict (type, lower(name)) where deleted_at is null do update set name = equipment.name
                where excluded.type <> all(%(one_of_a_kind)s)
            returning id
            """,
            item.model_dump() | {"one_of_a_kind": list(ONE_OF_A_KIND)},
        ).fetchone()
        if not row:
            raise HTTPException(422, f"{item.name} is already on the list")
        put(connection, row[0], item)


def edit_item(item_id: int, change: ItemChange) -> None:
    """Changes the name or type. A type that does not fit how the item is used is refused."""
    with saving() as connection:
        found = connection.execute(
            "select name, type, (select sum(quantity) from team.equipment_places where equipment_id = equipment.id)"
            " from team.equipment where id = %s and deleted_at is null for update",
            [item_id],
        ).fetchone()
        if not found:
            raise HTTPException(404, "Can't find this item. It may have been deleted")
        name, old_type, count = found
        new = {"name": name, "type": old_type} | change.model_dump(exclude_unset=True)
        if new["type"] != old_type:
            if connection.execute(
                "select 1 from team.folders where camera_id = %(id)s union all"
                " select 1 from team.event_cards where sd_card_id = %(id)s union all"
                " select 1 from team.event_drives where drive_id = %(id)s",
                {"id": item_id},
            ).fetchone():
                raise HTTPException(422, f"{name} is on events, so its type can't change")
            if connection.execute("select 1 from team.equipment_places where inside_id = %s", [item_id]).fetchone():
                raise HTTPException(422, f"Take everything out of {name} first")
            if new["type"] in ONE_OF_A_KIND and count > 1:
                raise HTTPException(422, f"There are {count} of {name}. Remove all but one first")
        connection.execute("update team.equipment set name = %s, type = %s where id = %s", [new["name"], new["type"], item_id])


def move_item(place_id: int, move: Move) -> None:
    """Takes some or all of what is in one place and puts it in another. The total never changes."""
    with saving() as connection:
        check_active(connection, move.member_id)
        equipment_id, _ = take(connection, place_id, move.quantity)
        put(connection, equipment_id, move)


def remove_item(place_id: int, quantity: int) -> None:
    """Takes some away, like a battery that died. Taking the last one deletes the item."""
    with saving() as connection:
        equipment_id, left_here = take(connection, place_id, quantity)
        # Locked, so nothing can be moved into it meanwhile (see put and check_there).
        name, = connection.execute(
            "select name from team.equipment where id = %s for update", [equipment_id]
        ).fetchone()
        if left_here or connection.execute("select 1 from team.equipment_places where equipment_id = %s", [equipment_id]).fetchone():
            return  # some are still somewhere
        if connection.execute("select 1 from team.equipment_places where inside_id = %s", [equipment_id]).fetchone():
            raise HTTPException(422, f"Take everything out of {name} first")
        if connection.execute(
            "select 1 from team.event_cards join team.events on events.id = event_id"
            " where sd_card_id = %s and events.deleted_at is null",
            [equipment_id],
        ).fetchone():
            raise HTTPException(422, f"{name} still holds data. Transfer it first")
        check_other_copies(connection, equipment_id)
        connection.execute("update team.equipment set deleted_at = now() where id = %s", [equipment_id])
        put(connection, equipment_id, Move(quantity=quantity))  # kept In storage, where restoring brings it back


def check_other_copies(connection: Connection, drive_id: int) -> None:
    """Without this drive, nobody could find these events. A copy on an SD card doesn't count: cards get emptied."""
    events = [name for name, in connection.execute(
        """
        select name from team.events
        where deleted_at is null and id in (select event_id from team.event_drives where drive_id = %(id)s)
            and not exists (
                select from team.event_drives other join team.equipment on equipment.id = other.drive_id
                where event_id = events.id and other.drive_id <> %(id)s and equipment.deleted_at is null
            )
        order by starts_on desc, id desc
        """,
        {"id": drive_id},
    )]
    if events:
        first = events[:3] + ([f"{len(events) - 3} more"] if len(events) > 3 else [])
        names = " and ".join(filter(None, [", ".join(first[:-1]), first[-1]]))
        are = "is" if len(events) == 1 else "are"
        raise HTTPException(422, f"{names} {are} only on this drive. Move its events to another drive first")


def take(connection: Connection, place_id: int, quantity: int) -> tuple[int, int]:
    """Takes some or all of what is at a place. Returns the item and how many are left there."""
    found = connection.execute(
        "select equipment_id, quantity from team.equipment_places where id = %s"
        " and equipment_id in (select id from team.equipment where deleted_at is null) for update",
        [place_id],
    ).fetchone()
    if not found:
        raise HTTPException(409, "Someone has just moved it. Look where it is now")
    equipment_id, there = found
    if quantity > there:
        raise HTTPException(422, f"Only {there} {'is' if there == 1 else 'are'} there")
    if quantity == there:
        connection.execute("delete from team.equipment_places where id = %s", [place_id])
    else:
        connection.execute("update team.equipment_places set quantity = quantity - %s where id = %s", [quantity, place_id])
    return equipment_id, there - quantity


def put(connection: Connection, equipment_id: int, spot: Move) -> None:
    connection.execute(
        """
        insert into team.equipment_places (equipment_id, type, quantity, member_id, inside_id, inside_type)
        select id, type, %(quantity)s, %(member_id)s, %(inside_id)s,
            (select type from team.equipment where id = %(inside_id)s and deleted_at is null for share)
        from team.equipment where id = %(equipment_id)s
        on conflict (equipment_id, member_id, inside_id) do update
            set quantity = equipment_places.quantity + excluded.quantity
        """,
        spot.model_dump() | {"equipment_id": equipment_id},
    )
