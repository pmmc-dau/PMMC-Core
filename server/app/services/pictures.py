from app.core import database
from app.models.person import Person
from app.services.events import saving


def find_pictures() -> dict[int | str, str]:
    with database.pool.connection() as connection:
        return dict(
            connection.execute("select id, picture from team.members where picture is not null").fetchall()
            + connection.execute("select 'pmmc', picture from team.pmmc_account where picture is not null").fetchall()
        )


def save_picture(person: Person, picture: str | None) -> None:
    """Only ever their own. None removes it."""
    with saving() as connection:
        if person.kind == "pmmc":
            connection.execute("update team.pmmc_account set picture = %s", [picture])
        else:
            connection.execute("update team.members set picture = %s where id = %s", [picture, person.member_id])
