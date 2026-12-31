"""Everyone sees the pictures. Each member changes only their own, and the PMMC account only its own."""
from typing import Annotated

from fastapi import APIRouter, Body

from app.models.member import Picture
from app.services.people import CurrentPerson
from app.services.pictures import find_pictures, save_picture

router = APIRouter(tags=["Pictures"])


@router.get("/members/pictures")
def pictures(person: CurrentPerson) -> dict[int | str, str]:
    """By member id, past members too, and "pmmc" for the PMMC account. Whoever has none is left out. Apart from the team list, because it is much bigger."""
    return find_pictures()


@router.put("/me/picture", status_code=204)
def put_picture(person: CurrentPerson, picture: Annotated[Picture, Body()]) -> None:
    """The browser makes it small first."""
    save_picture(person, picture)


@router.delete("/me/picture", status_code=204)
def delete_picture(person: CurrentPerson) -> None:
    """Their initials show again."""
    save_picture(person, None)
