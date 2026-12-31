import os
import subprocess
import sys
import time

import psycopg
from fastapi.testclient import TestClient

from app.core import database
from app.main import app
from tests.conftest import login


def test_health(client):
    assert client.get("/api/health").json() == {"ok": True}
    assert client.get("/api/health/database").json() == {"ok": True}


def test_database_out_of_reach(client, monkeypatch):
    def fail():
        raise psycopg.OperationalError

    monkeypatch.setattr(database.pool, "connection", fail)
    assert client.get("/api/health/database").status_code == 503


def test_all_connections_dropped(client, db, monkeypatch):
    """As when the database restarts: the next request connects again at once."""
    def drop():
        with database.pool.connection(), database.pool.connection(), database.pool.connection():
            pass
        dropped = db.execute(
            "select pg_terminate_backend(pid) from pg_stat_activity where datname = current_database() and pid <> pg_backend_pid()"
        ).fetchall()
        assert len(dropped) >= 3
        started = time.monotonic()
        with database.pool.connection() as connection:
            assert connection.execute("select 1").fetchone() == (1,)
        return time.monotonic() - started

    drained, drain = [], database.pool.drain
    monkeypatch.setattr(database.pool, "drain", lambda: (drained.append(True), drain()))
    assert drop() < 2
    assert drained == [True]


def test_nothing_is_kept_in_the_browser(client):
    club = login("club@example.com")
    for answer, status in (
        (client.get("/api/members/team", headers=club), 200),
        (client.get("/api/members/team"), 401),
        (client.get("/api/events", headers=club), 422),
    ):
        assert (answer.status_code, answer.headers["cache-control"]) == (status, "no-store")


def test_no_public_pages_or_redirects(client):
    for path in ("/api/docs", "/api/openapi.json", "/docs", "/redoc", "/openapi.json", "/api/members/"):
        assert client.get(path, follow_redirects=False).status_code == 404, path


def test_odd_values_are_refused(client, db):
    careful = TestClient(app, raise_server_exceptions=False)  # a mistake in the server gives 500 here, as online
    club = login("club@example.com")

    def refused(method, path, body=None):
        answer = careful.request(method, path, content=body, headers=club | {"Content-Type": "application/json"})
        assert (answer.status_code, answer.json()) == (422, {"detail": "Check what you typed"}), (path, body)

    for name in (r"a\u0000b", r"a\ud83d"):  # a null character, and half an emoji
        refused("POST", "/api/equipment", '{"name": "%s", "type": "Mic"}' % name)
    for quantity in ("3000000000", "NaN", '"many"'):
        refused("POST", "/api/equipment", '{"name": "Mic", "type": "Mic", "quantity": %s}' % quantity)
    refused("POST", "/api/equipment", "{")
    refused("GET", "/api/events/busy?starts_on=2026-12-05&ends_on=2026-12-03")
    refused("GET", "/api/events?start=soon")
    # An id no row can have finds nothing, or is refused.
    assert client.post("/api/equipment", json={"name": "Mic", "type": "Mic", "member_id": 2**63}, headers=club).status_code == 422
    for path in ("events", "events/1/cards", "events/1/drives"):
        assert careful.delete(f"/api/{path}/9223372036854775808", headers=club).status_code in (404, 422)
    assert db.execute("select count(*) from team.equipment").fetchone() == (0,)


def test_text_that_is_too_long_or_cannot_be_seen(client):
    club = login("club@example.com")
    event = {"name": "Dance", "venue": "Ground", "starts_on": "2026-12-23", "ends_on": "2026-12-23", "start_time": "18:00"}
    for path, body, field, longest in (
        ("events", event, "name", 200),
        ("events", event, "venue", 500),
        ("equipment", {"name": "Mic", "type": "Mic"}, "name", 200),
        ("members", {"name": "Asha", "email": "asha@example.com"}, "name", 200),
        ("old-events", {"name": "Old", "date": "2024-01-01", "drive_ids": [0]}, "name", 200),
    ):
        send = lambda text: client.post(f"/api/{path}", json=body | {field: text}, headers=club)  # noqa: B023, E731
        assert send("a" * (longest + 1)).json() == {"detail": f"Use at most {longest} letters"}
        assert send(" \u200b ").json() == {"detail": "Add a venue" if field == "venue" else "Add a name"}
        if path != "old-events":
            assert send(" " + "a" * longest).status_code in (201, 204)
    item = client.get("/api/equipment", headers=club).json()[0]["id"]
    assert client.put(f"/api/equipment/{item}", json={"name": "a" * 201}, headers=club).status_code == 422
    assert client.post(f"/api/deleted/equipment/{item}/restore", json={"name": "a" * 201}, headers=club).status_code == 422
    assert client.post("/api/events/1/folders", json={"camera_id": 1, "label": "a" * 201}, headers=club).status_code == 422
    assert client.patch("/api/parts/1", json={"description": "a" * 201}, headers=club).status_code == 422


def test_missing_settings_are_named():
    answer = subprocess.run(
        [sys.executable, "-c", "import app.main"], env=os.environ | {"PMMC_EMAIL": ""}, capture_output=True, text=True
    )
    assert answer.stderr.strip() == "Missing in server/.env: PMMC_EMAIL"
