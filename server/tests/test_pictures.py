from io import BytesIO

from openpyxl import load_workbook

from tests.conftest import login
from tests.test_coverage import PMMC
from tests.test_members import ASHA, add_member, team

BELA = login("bela@example.com")
PICTURE = "data:image/jpeg;base64,/9j/" + "A" * 400


def put(client, picture, as_=ASHA):
    return client.put("/api/me/picture", json=picture, headers=as_).status_code


def pictures(client, as_=PMMC):
    return client.get("/api/members/pictures", headers=as_).json()


def test_a_member_changes_only_their_own_picture(client):
    add_member(client)
    add_member(client, "Bela", "bela@example.com")
    asha, bela = (str(team(client)[name]["id"]) for name in ("Asha", "Bela"))
    assert pictures(client) == {}
    assert put(client, PICTURE) == 204
    assert put(client, PICTURE + "BBBB", BELA) == 204
    assert pictures(client, BELA) == {asha: PICTURE, bela: PICTURE + "BBBB"}  # everyone sees them
    assert put(client, PICTURE + "CCCC", PMMC) == 204  # its own: the members keep theirs
    assert pictures(client, ASHA) == {asha: PICTURE, bela: PICTURE + "BBBB", "pmmc": PICTURE + "CCCC"}
    assert client.delete("/api/me/picture", headers=PMMC).status_code == 204
    assert pictures(client) == {asha: PICTURE, bela: PICTURE + "BBBB"}
    assert put(client, PICTURE, login("stranger@example.com")) == 403
    assert client.get("/api/members/pictures").status_code == 401

    assert client.delete("/api/me/picture", headers=ASHA).status_code == 204
    assert pictures(client) == {bela: PICTURE + "BBBB"}
    client.post(f"/api/members/{bela}/remove", headers=PMMC)
    assert put(client, PICTURE, BELA) == 403  # no longer on the team, but the picture stays with their record
    assert pictures(client) == {bela: PICTURE + "BBBB"}


def test_only_small_jpegs(client):
    add_member(client)
    longest = PICTURE + "A" * (30000 - len(PICTURE))
    for wrong in (
        "", None, 5, ["x"], "https://example.com/me.jpg", "data:image/svg+xml;base64,/9j/AAAA", "data:image/png;base64,iVBORw0KGgo=",
        "data:image/jpeg;base64,PHN2Zz4=", PICTURE + "\n", PICTURE + '" onload="x', longest + "A",
    ):
        assert put(client, wrong) == 422, wrong
    assert pictures(client) == {}
    assert put(client, longest) == 204
    # Whole in the backup: a cell holds 32,767 characters.
    header, asha = load_workbook(BytesIO(client.get("/api/backup", headers=PMMC).content))["members"].values
    assert dict(zip(header, asha))["picture"] == longest
