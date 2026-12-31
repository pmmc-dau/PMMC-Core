import pytest

from tests.conftest import login
from tests.test_coverage import PMMC, add

ASHA = login("asha@example.com")


@pytest.fixture
def ids(db):
    """Asha is on the team. There are two cards, two drives and a camera."""
    db.execute("insert into team.members (name, email) values ('Asha', 'asha@example.com')")
    items = (("SD card", "L2"), ("SD card", "L1"), ("Drive", "Pibox"), ("Drive", "Seagate"), ("Camera", "R10"))
    return {
        name: db.execute("insert into team.equipment (type, name) values (%s, %s) returning id", [type, name]).fetchone()[0]
        for type, name in items
    }


@pytest.fixture
def where(client, ids):
    """The names of the events on each card and drive."""
    def ask():
        items = client.get("/api/cards-and-drives", headers=ASHA).json()
        return {item["name"]: [event["name"] for event in item["events"]] for item in items}
    return ask


def test_a_card_from_event_to_drive(client, ids, where):
    dance, play = (add(client, name, day).json()["id"] for name, day in (("Dance", "2026-12-23"), ("Play", "2026-12-22")))
    for event in (dance, play, play):  # adding it twice changes nothing
        assert client.put(f"/api/events/{event}/cards/{ids['L1']}", headers=ASHA).status_code == 204
    client.put(f"/api/events/{dance}/cards/{ids['L2']}", headers=ASHA)
    assert where() == {"L1": ["Play", "Dance"], "L2": ["Dance"], "Pibox": [], "Seagate": []}

    url = f"/api/events/{dance}/cards/{ids['L1']}/transfer"
    both = [ids["Pibox"], ids["Seagate"]]
    assert sorted(client.post(url, json=both, headers=ASHA).json()) == sorted(both)
    assert where() == {"L1": ["Play"], "L2": ["Dance"], "Pibox": ["Dance"], "Seagate": ["Dance"]}
    assert client.post(url, json=both, headers=ASHA).status_code == 409  # someone was faster

    # The second card goes to one of the same drives. The other drive stays.
    second = client.post(f"/api/events/{dance}/cards/{ids['L2']}/transfer", json=both[:1], headers=ASHA)
    assert (second.status_code, second.json()) == (200, [])  # nothing new, so undo leaves the drives alone
    assert where() == {"L1": ["Play"], "L2": [], "Pibox": ["Dance"], "Seagate": ["Dance"]}


def test_fixing_mistakes(client, ids, where):
    event = add(client).json()["id"]
    card, pibox, seagate = (f"/api/events/{event}/{item}" for item in (f"cards/{ids['L1']}", f"drives/{ids['Pibox']}", f"drives/{ids['Seagate']}"))
    client.put(card, headers=ASHA)
    assert client.delete(card, headers=ASHA).status_code == 204
    assert where()["L1"] == []

    for drive in (pibox, pibox, seagate):
        assert client.put(drive, headers=ASHA).status_code == 204
    assert client.delete(pibox, headers=ASHA).status_code == 204
    assert (where()["Pibox"], where()["Seagate"]) == ([], ["Event"])


def test_a_refused_transfer_changes_nothing(client, ids, where):
    event = add(client).json()["id"]
    client.put(f"/api/events/{event}/cards/{ids['L1']}", headers=ASHA)
    before = where()
    for drives in ([], [ids["L2"]], [ids["Pibox"], ids["R10"]], [0]):
        answer = client.post(f"/api/events/{event}/cards/{ids['L1']}/transfer", json=drives, headers=ASHA)
        assert answer.status_code == 422, drives
    assert where() == before


def test_only_cards_hold_events_and_only_drives_store_them(client, ids):
    event = add(client).json()["id"]
    for wrong in (ids["Pibox"], ids["R10"], 0):
        answer = client.put(f"/api/events/{event}/cards/{wrong}", headers=ASHA)
        assert (answer.status_code, answer.json()["detail"]) == (422, "Can't find this SD card")
    answer = client.put(f"/api/events/{event}/drives/{ids['L1']}", headers=ASHA)
    assert (answer.status_code, answer.json()["detail"]) == (422, "Can't find this drive")


def test_nothing_goes_on_a_deleted_card_or_drive(client, db, ids, where):
    event = add(client).json()["id"]
    client.put(f"/api/events/{event}/cards/{ids['L1']}", headers=ASHA)
    db.execute("update team.equipment set deleted_at = now() where name in ('L2', 'Seagate')")
    before = where()
    drives = [ids["Pibox"], ids["Seagate"]]
    for method, path, body, problem in (
        ("POST", f"events/{event}/cards/{ids['L1']}/transfer", drives, "Can't find this drive"),
        ("PUT", f"events/{event}/drives/{ids['Seagate']}", None, "Can't find this drive"),
        ("PUT", f"events/{event}/cards/{ids['L2']}", None, "Can't find this SD card"),
        ("POST", "old-events", {"name": "Old", "date": "2024-01-01", "drive_ids": drives}, "Can't find this drive"),
    ):
        answer = client.request(method, f"/api/{path}", json=body, headers=PMMC)
        assert (answer.status_code, answer.json()["detail"]) == (422, problem), path
    assert where() == before  # L1 still holds the event


def test_cards_and_drives_stay_on_old_and_deleted_events(client, db, ids, where):
    client.post("/api/old-events", json={"name": "Old", "date": "2024-01-01", "drive_ids": [ids["Pibox"]]}, headers=PMMC)
    old, = db.execute("select id from team.events").fetchone()
    assert client.delete(f"/api/events/{old}/drives/{ids['Pibox']}", headers=ASHA).status_code == 404
    assert where()["Pibox"] == ["Old"]

    event = add(client).json()["id"]
    urls = [f"/api/events/{event}/cards/{ids['L1']}", f"/api/events/{event}/drives/{ids['Pibox']}"]
    for url in urls:
        client.put(url, headers=ASHA)
    client.delete(f"/api/events/{event}", headers=PMMC)
    for url in urls:
        assert client.delete(url, headers=ASHA).status_code == 404
    client.post(f"/api/deleted/event/{event}/restore", headers=PMMC)
    assert (where()["L1"], where()["Pibox"]) == (["Event"], ["Old", "Event"])


def test_moving_a_drives_events(client, db, ids, where):
    pibox, seagate = ids["Pibox"], ids["Seagate"]
    for name, day, drives in (
        ("Tarang'22", "2022-03-01", [pibox]), ("Hackout'24", "2024-03-09", [pibox]), ("Navratri", "2024-10-03", [pibox]),
        ("Convocation", "2025-03-01", [pibox]), ("Both", "2025-06-01", [pibox, seagate]),
    ):
        client.post("/api/old-events", json={"name": name, "date": day, "drive_ids": drives}, headers=PMMC)
    gone = add(client, "Gone").json()["id"]
    client.put(f"/api/events/{gone}/drives/{pibox}", headers=ASHA)
    client.delete(f"/api/events/{gone}", headers=PMMC)
    db.execute("insert into team.equipment_places (equipment_id, type, quantity) select id, type, 1 from team.equipment")
    place, = db.execute("select id from team.equipment_places where equipment_id = %s", [pibox]).fetchone()
    delete = lambda: client.delete(f"/api/equipment/places/{place}", headers=PMMC)  # noqa: E731
    id_of = dict(db.execute("select name, id from team.events").fetchall())
    named = [id_of[name] for name in ("Navratri", "Convocation")]
    move = lambda start, to, who=PMMC, events=named: client.put(f"/api/drives/{start}/events-to/{to}", json=events, headers=who)  # noqa: E731

    end = "only on this drive. Move its events to another drive first"
    assert (delete().status_code, delete().json()["detail"]) == (422, f"Convocation, Navratri, Hackout'24 and 1 more are {end}")
    db.execute("delete from team.event_drives using team.events where events.id = event_id and name = 'Tarang''22'")
    assert delete().json()["detail"] == f"Convocation, Navratri and Hackout'24 are {end}"
    db.execute("delete from team.event_drives using team.events where events.id = event_id and name = 'Hackout''24'")
    assert delete().json()["detail"] == f"Convocation and Navratri are {end}"

    before = where()
    db.execute("insert into team.equipment (type, name, deleted_at) values ('Drive', 'Lost', now())")
    lost, = db.execute("select id from team.equipment where name = 'Lost'").fetchone()
    for start, to in ((pibox, pibox), (pibox, ids["L1"]), (ids["R10"], pibox), (pibox, lost), (lost, pibox), (pibox, 0)):
        assert move(start, to).status_code == 422
    assert move(pibox, seagate, ASHA).status_code == 403
    assert client.put(f"/api/drives/{pibox}/events-to/{seagate}", headers=PMMC).status_code == 422  # without a list
    assert move(pibox, seagate, events=[]).status_code == 204
    assert where() == before

    # Only the named event moves. What is not on the drive is skipped, and not put on the other one.
    assert move(pibox, seagate, events=[id_of["Navratri"], id_of["Hackout'24"], 0]).status_code == 204
    assert (where()["Pibox"], where()["Seagate"]) == (["Convocation", "Both"], ["Navratri", "Both"])
    assert delete().json()["detail"] == "Convocation is only on this drive. Move its events to another drive first"
    client.delete(f"/api/events/{id_of['Convocation']}", headers=PMMC)  # named, and then deleted by someone else: it still moves
    assert move(pibox, seagate, events=named + [id_of["Both"]]).status_code == 204
    client.post(f"/api/deleted/event/{id_of['Convocation']}/restore", headers=PMMC)
    assert (where()["Pibox"], where()["Seagate"]) == ([], ["Navratri", "Convocation", "Both"])

    # A deleted event nobody named stays on the drive, and doesn't stop the delete.
    assert db.execute("select drive_id from team.event_drives where event_id = %s", [gone]).fetchall() == [(pibox,)]
    assert delete().status_code == 204
    assert move(pibox, seagate).status_code == 422  # deleted now
    restored = client.post(f"/api/deleted/event/{gone}/restore", headers=PMMC)
    assert restored.json()["detail"] == "Its photos are on Pibox, which was deleted. Restore it first"


def test_deleted_events_and_strangers(client, ids, where):
    event = add(client).json()["id"]
    card = f"/api/events/{event}/cards/{ids['L1']}"
    client.put(card, headers=ASHA)
    client.delete(f"/api/events/{event}", headers=PMMC)
    assert where()["L1"] == []
    assert client.put(card, headers=ASHA).status_code == 404
    assert client.post(f"{card}/transfer", json=[ids["Pibox"]], headers=ASHA).status_code == 404
    assert client.put(f"/api/events/{event}/drives/{ids['Pibox']}", headers=ASHA).status_code == 404

    stranger = login("stranger@example.com")
    assert client.get("/api/cards-and-drives", headers=stranger).status_code == 403
    assert client.put(card, headers=stranger).status_code == 403
