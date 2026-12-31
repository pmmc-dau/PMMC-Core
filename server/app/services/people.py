"""Decides who may come in. Every endpoint with team data asks for CurrentPerson or PmmcAccount."""
from typing import Annotated

from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from psycopg.rows import dict_row

from app.core import config, database, security
from app.models.person import Person


def current_person(login: Annotated[HTTPAuthorizationCredentials, Depends(HTTPBearer())]) -> Person:
    user_id, email = security.google_login(login.credentials)
    # Read on every request, so removing someone works at once. auth.identities is Supabase's own table: the email
    # of a login can be changed, the Google account behind it can't.
    with database.pool.connection() as connection:
        account = connection.cursor(row_factory=dict_row).execute(
            "select members.id as member_id, name, role from auth.identities"
            " left join team.members on members.email = %(email)s and left_at is null"
            " where user_id = %(user_id)s and provider = 'google' and lower(identities.email) = %(email)s",
            {"user_id": user_id, "email": email},
        ).fetchone()
    if account and email == config.PMMC_EMAIL:
        return Person(kind="pmmc", name="PMMC", email=email)
    if not account or account["member_id"] is None:
        raise HTTPException(403, "This account is not on the team list")
    return Person(kind="member", email=email, **account)


CurrentPerson = Annotated[Person, Depends(current_person)]


def pmmc_account(person: CurrentPerson) -> Person:
    if person.kind != "pmmc":
        raise HTTPException(403, "Only the PMMC account can do this")
    return person


PmmcAccount = Annotated[Person, Depends(pmmc_account)]
