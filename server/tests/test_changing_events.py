import time
from concurrent.futures import ThreadPoolExecutor

import psycopg
import pytest
from fastapi import HTTPException

from app.core import database
from app.services.events import saving
from tests.conftest import login

PMMC = login("club@example.com")
EVENT = {"name": "Band night", "venue": "Ground", "starts_on": "2026-12-23", "ends_on": "2026-12-23", "start_time": "18:00:00"}
FEST = {"name": "Fest", "venue": "Campus", "starts_on": "2026-12-22", "ends_on": "2026-12-24"}


def add(client, details, **changes):
    answer = client.post("/api/events", json=details | changes, headers=PMMC)
    assert answer.status_code == 201, answer.text
    return answer.json()


def change(client, event, **changes):
    return client.put(f"/api/events/{event['id']}", json=event | {"covering": None} | changes, headers=PMMC)


def get(client, event):
    return client.get(f"/api/events/{event['id']}", headers=PMMC)


def test_add_and_change(client):
    event = add(client, EVENT, name="  Band night ", end_time="00:30:00")
    assert event | EVENT == event and event["end_time"] == "00:30:00" and event["covering"] == []
    changed = change(client, event, name="Open mic", start_time="19:00:00", end_time=None)
    assert changed.status_code == 200
    assert get(client, event).json() == changed.json() == event | {"name": "Open mic", "start_time": "19:00:00", "end_time": None}


def test_an_event_holds_events_once_one_goes_inside(client, db):
    asha, camera, card = (db.execute(sql).fetchone()[0] for sql in (
        "insert into team.members (name, email) values ('Asha', 'asha@example.com') returning id",
        "insert into team.equipment (name, type) values ('Canon R10', 'Camera') returning id",
        "insert into team.equipment (name, type) values ('L1', 'SD card') returning id",
    ))
    big = lambda **more: add(client, EVENT, name="Concours", starts_on="2026-12-22", ends_on="2026-12-24", **more)  # noqa: E731
    concours = big(covering=[asha])
    assert not concours["is_fest"]
    inside = add(client, EVENT, parent_event_id=concours["id"], covering=[asha])
    after = get(client, concours).json()
    assert after == concours | {"is_fest": True, "covering": []} and inside["parent_event_id"] == concours["id"]
    add(client, EVENT, parent_event_id=concours["id"])  # the next ones change nothing
    assert get(client, concours).json() == after

    # An event that is there already can go inside too, and only on a day of the other.
    other, solo = big(), add(client, EVENT)
    outside = change(client, solo, parent_event_id=other["id"], starts_on="2026-12-30", ends_on="2026-12-30")
    assert outside.status_code == 422 and not get(client, other).json()["is_fest"]
    assert change(client, solo, parent_event_id=other["id"]).status_code == 200 and get(client, other).json()["is_fest"]

    def refused(event):
        answer = client.post("/api/events", json=EVENT | {"parent_event_id": event["id"]}, headers=PMMC)
        assert answer.status_code == 422 and not get(client, event).json()["is_fest"]
        return answer.json()["detail"]

    assert "is not on this day" in refused(inside)  # no event inside an event that is inside another
    own = "The other event has its own folders, SD cards or drives, so no event can go inside it"
    with_folder, with_card = big(covering=[asha]), big()
    assert client.post(f"/api/events/{with_folder['id']}/folders", json={"camera_id": camera, "label": "", "assignee_id": None}, headers=PMMC).status_code == 204
    assert client.put(f"/api/events/{with_card['id']}/cards/{card}", headers=PMMC).status_code == 204
    assert refused(with_folder) == refused(with_card) == own
    assert get(client, with_folder).json()["covering"]
    assert "60 days" in refused(add(client, EVENT, name="Long", starts_on="2026-12-01", ends_on="2027-03-01"))


def test_an_event_is_ordinary_again_without_events_inside(client, db):
    asha, camera, card, drive = (db.execute(sql).fetchone()[0] for sql in (
        "insert into team.members (name, email) values ('Asha', 'asha@example.com') returning id",
        "insert into team.equipment (name, type) values ('Canon R10', 'Camera') returning id",
        "insert into team.equipment (name, type) values ('L1', 'SD card') returning id",
        "insert into team.equipment (name, type) values ('Pibox', 'Drive') returning id",
    ))
    folder = {"camera_id": camera, "label": "", "assignee_id": None}
    concours = add(client, EVENT, name="Concours", starts_on="2026-12-22", ends_on="2026-12-24")
    url = f"/api/events/{concours['id']}"
    holds = lambda: get(client, concours).json()["is_fest"]  # noqa: E731
    restore = lambda kind, item_id: client.post(f"/api/deleted/{kind}/{item_id}/restore", headers=PMMC)  # noqa: E731

    assert client.post(f"{url}/folders", json=folder, headers=PMMC).status_code == 204
    folder_id = client.get(f"{url}/folders", headers=PMMC).json()[0]["id"]
    assert client.delete(f"/api/folders/{folder_id}", headers=PMMC).status_code == 204
    first, second = (add(client, EVENT, parent_event_id=concours["id"]) for _ in range(2))

    # Nothing can be added that its page would not show.
    for answer in (
        client.post(f"{url}/folders", json=folder, headers=PMMC),
        client.put(f"{url}/cards/{card}", headers=PMMC),
        client.put(f"{url}/drives/{drive}", headers=PMMC),
        client.put(f"{url}/covering", json={"add": [asha]}, headers=PMMC),
        client.put(url, json={"covering": {"add": [asha]}}, headers=PMMC),
        restore("folder", folder_id),
    ):
        assert answer.status_code == 422 and "has events inside it now" in answer.json()["detail"]

    # The last one inside goes: deleted, or moved out.
    client.delete(f"/api/events/{first['id']}", headers=PMMC)
    assert holds()
    client.delete(f"/api/events/{second['id']}", headers=PMMC)
    assert not holds()
    assert restore("event", first["id"]).status_code == 204 and holds()
    assert change(client, first, parent_event_id=None).status_code == 200 and not holds()

    # With its own folder again, no event comes back inside it.
    assert restore("folder", folder_id).status_code == 204
    assert "has its own folders" in restore("event", second["id"]).json()["detail"] and not holds()


def test_only_what_is_sent_changes(client, db):
    asha = db.execute("insert into team.members (name, email) values ('Asha', 'asha@example.com') returning id").fetchone()[0]
    fest = add(client, FEST)
    event = add(client, EVENT, parent_event_id=fest["id"], end_time="20:00:00", covering=[asha])
    put = lambda event, **sent: client.put(f"/api/events/{event['id']}", json=sent, headers=PMMC)  # noqa: E731
    assert put(event, venue="Hall").json() == event | {"venue": "Hall"}
    assert put(event).json() == event | {"venue": "Hall"}
    # Sent as null: emptied where that is allowed, refused where it is not.
    assert put(event, end_time=None, parent_event_id=None).json() == event | {"venue": "Hall", "end_time": None, "parent_event_id": None}
    assert put(event, name=None).status_code == put(event, starts_on=None).status_code == 422
    # The rules look at the whole event, not only at what was sent.
    assert put(event, start_time=None).json()["detail"] == "Add a start time"
    assert put(event, ends_on="2026-12-22").json()["detail"] == "The last day is before the first day"

    inside = add(client, EVENT, parent_event_id=fest["id"])
    assert put(fest, name="Tarang").json() == fest | {"name": "Tarang", "is_fest": True}
    assert get(client, inside).json() == inside
    put(fest, starts_on="2026-12-29", ends_on="2026-12-31")
    assert get(client, inside).json() == inside | {"starts_on": "2026-12-30", "ends_on": "2026-12-30"}


@pytest.mark.parametrize(
    ("wrong", "message"),
    [
        ({"name": " "}, "Add a name"),
        ({"venue": ""}, "Add a venue"),
        ({"ends_on": "2026-12-22"}, "The last day is before the first day"),
        ({"start_time": None}, "Add a start time"),
        ({"start_time": None, "ends_on": "2026-12-24", "end_time": "20:00"}, "Add a start time"),
        ({"parent_event_id": 0}, "The event it is inside is not on this day. It may have been changed or deleted"),
    ],
)
def test_mistakes_are_explained(client, wrong, message):
    answer = client.post("/api/events", json=EVENT | wrong, headers=PMMC)
    assert (answer.status_code, answer.json()["detail"]) == (422, message)


def test_events_stay_within_their_fest(client):
    fest = add(client, FEST)
    first, last = (add(client, EVENT, parent_event_id=fest["id"], starts_on=day, ends_on=day) for day in ("2026-12-22", "2026-12-24"))
    ordinary = add(client, EVENT)
    for wrong in (
        {"parent_event_id": fest["id"], "starts_on": "2026-12-21"},
        {"parent_event_id": fest["id"], "ends_on": "2026-12-25"},
        {"parent_event_id": first["id"]},
    ):
        assert client.post("/api/events", json=EVENT | wrong, headers=PMMC).status_code == 422
    assert change(client, first, ends_on="2026-12-25").status_code == 422
    for wrong in ({"starts_on": "2026-12-23"}, {"ends_on": "2026-12-23"}):
        assert change(client, fest, **wrong).json()["detail"] == "Some of its events are outside these dates"
    assert get(client, fest).json() == fest | {"is_fest": True}


def test_a_moved_fest_takes_its_events_along(client):
    fest = add(client, FEST)
    event = add(client, EVENT, parent_event_id=fest["id"])
    same_days = add(client, EVENT)  # not part of the fest
    assert change(client, fest, starts_on="2026-12-21").status_code == 200  # only longer
    assert get(client, event).json() == event
    assert change(client, fest, starts_on="2027-01-04", ends_on="2027-01-07").status_code == 200  # 14 days later
    assert get(client, event).json() == event | {"starts_on": "2027-01-06", "ends_on": "2027-01-06"}
    assert get(client, same_days).json() == same_days


def test_a_fest_can_move_and_change_its_length_at_once(client):
    fest = add(client, FEST)
    first, last = (add(client, EVENT, parent_event_id=fest["id"], starts_on=day, ends_on=day) for day in ("2026-12-22", "2026-12-23"))
    days = lambda: [get(client, event).json()["starts_on"] for event in (first, last)]  # noqa: E731
    move = lambda start, end: client.put(f"/api/events/{fest['id']}", json={"starts_on": start, "ends_on": end}, headers=PMMC)  # noqa: E731
    assert move("2027-01-10", "2027-01-13").status_code == 200  # later and longer
    assert days() == ["2027-01-10", "2027-01-11"]
    assert move("2027-01-20", "2027-01-21").status_code == 200  # later and shorter
    assert days() == ["2027-01-20", "2027-01-21"]
    assert move("2027-01-18", "2027-01-24").status_code == 200  # only longer: its events stay
    assert days() == ["2027-01-20", "2027-01-21"]
    for start, end in (("2027-02-01", "2027-02-02"), ("2027-01-18", "2027-01-20")):  # too short
        assert move(start, end).json()["detail"] == "Some of its events are outside these dates"
    assert days() == ["2027-01-20", "2027-01-21"]


def test_dates_have_limits(client):
    year = "Choose a date from 2000 to 2100"
    for wrong in ({"starts_on": "0025-12-23"}, {"ends_on": "9999-12-23"}, {"starts_on": "1999-12-31"}, {"ends_on": "2101-01-01"}):
        answer = client.post("/api/events", json=EVENT | wrong, headers=PMMC)
        assert (answer.status_code, answer.json()["detail"]) == (422, year)
    old = {"name": "Old", "date": "0025-03-09", "drive_ids": [0]}
    assert client.post("/api/old-events", json=old, headers=PMMC).json()["detail"] == year

    long = "An event with events inside can last at most 60 days"
    fest = add(client, FEST, starts_on="2026-12-01", ends_on="2027-01-29")  # 60 days
    add(client, EVENT, parent_event_id=fest["id"])
    put = lambda event, **sent: client.put(f"/api/events/{event['id']}", json=sent, headers=PMMC)  # noqa: E731
    assert put(fest, ends_on="2027-01-30").json()["detail"] == long
    assert put(fest, ends_on="9999-01-30").json()["detail"] == year
    camp = add(client, EVENT, ends_on="2027-03-23")
    assert client.post("/api/events", json=EVENT | {"parent_event_id": camp["id"]}, headers=PMMC).json()["detail"] == long
    assert not put(camp, is_fest=True).json()["is_fest"]  # only the server decides that


def test_events_already_saved_with_odd_values_still_show(client, db):
    """From before the limits."""
    db.execute(
        "insert into team.events (name, venue, starts_on, ends_on) values (repeat('a', 300), 'Ground', '0025-01-01', '2150-01-01')"
    )
    [event] = client.get("/api/events?start=2026-01-01", headers=PMMC).json()
    assert client.put(f"/api/events/{event['id']}", json={"venue": "Hall"}, headers=PMMC).json() == event | {"venue": "Hall"}


def test_an_event_added_while_its_fest_is_deleted(client, db):
    fest = add(client, FEST)["id"]
    add(client, EVENT, parent_event_id=fest)
    with ThreadPoolExecutor() as threads, database.pool.connection() as other:
        with other.transaction():
            other.execute(
                "insert into team.events (name, venue, starts_on, ends_on, start_time, parent_event_id)"
                " values ('Solo', 'Ground', '2026-12-23', '2026-12-23', '18:00', %s)", [fest],
            )
            other.execute("set constraints all immediate")  # its check has run, but it is not saved yet
            deleting = threads.submit(client.delete, f"/api/events/{fest}", headers=PMMC)
            time.sleep(1)
        assert deleting.result().status_code == 204
    assert db.execute("select count(*) from team.events where deleted_at is null").fetchone() == (0,)


def test_a_stuck_save_does_not_stop_the_site(client, db):
    event = add(client, EVENT)["id"]
    save = lambda _: client.put(f"/api/events/{event}/mailed", headers=PMMC)  # noqa: E731
    with ThreadPoolExecutor() as threads, db.transaction():
        db.execute("select from team.events for update")
        start = time.monotonic()
        saves = [threads.submit(save, None) for _ in range(4)]  # with ours, every connection is taken
        time.sleep(0.5)
        assert client.get("/api/equipment", headers=PMMC).status_code == 200
        assert time.monotonic() - start < 6
        for answer in (saving.result() for saving in saves):
            assert (answer.status_code, answer.json()["detail"]) == (409, "Someone changed this at the same moment. Try again")
        assert time.monotonic() - start < 11  # someone next in line can wait twice
    # The limits end with each save, also a refused one.
    assert db.execute("show lock_timeout").fetchone() == ("0",)


def test_two_changes_at_the_same_moment():
    with pytest.raises(HTTPException) as problem, saving():
        raise psycopg.errors.DeadlockDetected
    assert (problem.value.status_code, problem.value.detail) == (409, "Someone changed this at the same moment. Try again")


def test_delete(client, db):
    fest = add(client, FEST)
    early, late = (add(client, EVENT, parent_event_id=fest["id"]) for _ in range(2))
    other = add(client, EVENT)
    for event in (early, fest):
        assert client.delete(f"/api/events/{event['id']}", headers=PMMC).status_code == 204
    left = client.get("/api/events?start=2026-12-01", headers=PMMC).json()
    assert [event["id"] for event in left] == [other["id"]]
    # Nothing is erased, and the fest can come back with only the events deleted along with it.
    times = dict(db.execute("select id, deleted_at from team.events").fetchall())
    assert times[fest["id"]] == times[late["id"]] != times[early["id"]] and times[other["id"]] is None
    for answer in (get(client, fest), change(client, fest), client.delete(f"/api/events/{late['id']}", headers=PMMC)):
        assert answer.status_code == 404
    assert client.post("/api/events", json=EVENT | {"parent_event_id": fest["id"]}, headers=PMMC).status_code == 422


def test_members_can_look_but_not_change(client, db):
    event = add(client, EVENT)
    db.execute("insert into team.members (name, email) values ('Asha', 'asha@example.com')")
    asha, url = login("asha@example.com"), f"/api/events/{event['id']}"
    assert client.get(url, headers=asha).json() == event
    for person, status in ((asha, 403), ({}, 401)):
        assert client.post("/api/events", json=EVENT, headers=person).status_code == status
        assert client.put(url, json=EVENT, headers=person).status_code == status
        assert client.delete(url, headers=person).status_code == status
    assert get(client, event).json() == event
