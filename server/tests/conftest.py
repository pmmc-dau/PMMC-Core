import time
import uuid

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient

from app.commands.migrate import migrate
from app.core import config, database, security
from app.main import app

# The tests empty the tables, so they only ever run on the temporary database.
if "@testdb:" not in config.DATABASE_URL:
    pytest.exit("Run the tests with: docker compose -f compose.test.yaml run --rm --build tests", 1)

OUR_KEY = ec.generate_private_key(ec.SECP256R1())


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as client:
        migrate()
        with database.pool.connection() as connection:
            # Supabase makes this table. Here is only what the login check reads.
            connection.execute(
                "create schema if not exists auth;"
                " create table if not exists auth.identities (user_id uuid, provider text, email text, identity_data jsonb)"
            )
        yield client


@pytest.fixture(autouse=True)
def db(client, monkeypatch):
    """An empty team list, and Supabase's public key replaced by ours."""
    public = jwt.algorithms.ECAlgorithm.to_jwk(OUR_KEY.public_key(), as_dict=True)
    monkeypatch.setattr(security.keys, "fetch_data", lambda: {"keys": [public | {"kid": "ours"}]})
    with database.pool.connection() as connection:
        connection.execute(
            "truncate team.members, team.events, team.event_coverage, team.equipment,"
            " team.event_cards, team.event_drives, team.folders, team.parts, team.equipment_places"
        )
        connection.execute("update team.pmmc_account set picture = null")
        # The Google accounts the tests log in with.
        connection.execute("truncate auth.identities")
        for name in ("Club", "asha", "bela", "stranger"):
            add_google_account(connection, f"{name}@example.com")
        yield connection


def user_id(address):
    return str(uuid.uuid5(uuid.NAMESPACE_DNS, address.lower()))


def add_google_account(db, address, provider="google"):
    db.execute("insert into auth.identities (user_id, provider, email) values (%s, %s, %s)", [user_id(address), provider, address])


def login(address, key=OUR_KEY, kid="ours", **changes):
    """The header a browser sends after logging in."""
    claims = {
        "sub": user_id(address),
        "email": address,
        "aud": "authenticated",
        "iss": security.ISSUER,
        "exp": time.time() + 3600,
        "app_metadata": {"provider": "google"},
    } | changes
    return {"Authorization": "Bearer " + jwt.encode(claims, key, "ES256", {"kid": kid})}
