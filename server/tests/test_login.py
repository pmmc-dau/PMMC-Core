import time

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec, rsa

from app.commands.migrate import migrate
from app.core import security
from tests.conftest import add_google_account, login, user_id


@pytest.fixture
def asha(db):
    db.execute("insert into team.members (name, email) values ('Asha', 'asha@example.com')")


def me(client, headers=None):
    return client.get("/api/me", headers=headers)


def test_pmmc_account_gets_in(client):
    answer = me(client, login("Club@Example.com"))
    assert answer.json() == {"kind": "pmmc", "member_id": None, "name": "PMMC", "role": None, "email": "club@example.com"}


def test_member_gets_in(client, asha):
    answer = me(client, login("Asha@example.com")).json()
    assert (answer["kind"], answer["name"], answer["role"]) == ("member", "Asha", "Core member")


def test_stranger_is_refused(client):
    assert me(client, login("stranger@example.com")).status_code == 403


def test_past_member_is_refused_at_once(client, db, asha):
    headers = login("asha@example.com")
    assert me(client, headers).status_code == 200
    db.execute("update team.members set left_at = now()")
    assert me(client, headers).status_code == 403


@pytest.mark.parametrize(
    "headers",
    [
        None,
        {"Authorization": "Bearer nonsense"},
        login("club@example.com", key=ec.generate_private_key(ec.SECP256R1())),
        login("club@example.com", kid="unknown"),
        login("club@example.com", exp=time.time() - 60),
        login("club@example.com", aud="anon"),
        login("club@example.com", iss="https://other.supabase.co/auth/v1"),
        {"Authorization": "Bearer " + jwt.encode({"email": "club@example.com"}, None, "none")},
    ],
    ids=["no login", "nonsense", "forged", "unknown key", "expired", "wrong audience", "other project", "unsigned"],
)
def test_bad_logins_are_refused(client, headers):
    assert me(client, headers).status_code == 401


def test_only_google_logins_count(client):
    assert me(client, login("club@example.com", app_metadata={"provider": "email"})).status_code == 403


def test_the_google_account_itself_is_checked(client, db, asha):
    # Someone else's login, with the email changed to one that may come in.
    for address in ("club@example.com", "asha@example.com"):
        assert me(client, login(address, sub=user_id("stranger@example.com"))).status_code == 403
        assert me(client, login(address, sub=user_id("nobody@example.com"))).status_code == 403
    # An email account with the right address is not a Google account.
    db.execute("truncate auth.identities")
    add_google_account(db, "club@example.com", provider="email")
    assert me(client, login("club@example.com")).status_code == 403


def test_odd_logins_are_refused(client, db, asha):
    key = rsa.generate_private_key(65537, 2048)
    claims = jwt.decode(login("club@example.com")["Authorization"][7:], options={"verify_signature": False})
    forged = {"Authorization": "Bearer " + jwt.encode(claims, key, "RS256", {"kid": "ours"})}
    assert me(client, forged).status_code == 401
    assert me(client, login("club@example.com", sub=None)).status_code == 401
    assert me(client, login("club@example.com", email=None)).status_code == 403
    assert me(client, login("club@example.com", app_metadata=None)).status_code == 403
    db.execute("insert into team.members (name, email) values ('Kim', 'kim@example.com')")
    add_google_account(db, "kim@example.com")
    assert me(client, login("kim@example.com", email="\u212aim@example.com")).status_code == 403  # the Kelvin sign, not a K


def test_a_login_from_the_future_blames_the_clock(client):
    for claim in ("iat", "nbf"):
        answer = me(client, login("club@example.com", **{claim: time.time() + 600}))
        assert (answer.status_code, answer.json()["detail"]) == (401, "The server's clock is wrong")
    assert me(client, login("club@example.com", iat=time.time() + 10)).status_code == 200  # a few seconds are fine


def test_supabase_out_of_reach(client, monkeypatch):
    def fail():
        raise jwt.PyJWKClientConnectionError("no network")

    monkeypatch.setattr(security.keys, "fetch_data", fail)
    security.keys.jwk_set_cache = None
    assert me(client, login("club@example.com")).status_code == 503


def test_migrations_run_once():
    assert migrate() == []


def test_other_database_users_see_nothing(db, asha):
    db.execute("create role browser; grant usage on schema team to browser; grant select on team.members to browser")
    db.execute("set role browser")
    assert db.execute("select * from team.members").fetchall() == []
    db.execute("reset role; drop owned by browser; drop role browser")
