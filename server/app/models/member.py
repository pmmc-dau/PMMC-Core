from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, StringConstraints

from app.models.fields import Text

Role = Literal["Convenor", "Dy. Convenor", "Core member"]
# A JPEG only: /9j/ is how every one starts. Anything else, such as a web address, could follow whoever looks at it.
Picture = Annotated[str, StringConstraints(max_length=30000, pattern=r"^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]+={0,2}$")]


class Member(BaseModel):
    id: int
    name: str


class TeamMember(Member):
    """A member, past ones too, with what they would have to hand over before leaving."""

    role: Role  # shown only, gives no extra rights
    email: str
    left_at: datetime | None  # empty means on the team
    has: list[str]  # equipment with them directly. A bag counts once, with everything inside it
    work: int  # parts not uploaded yet
    covering: int  # events from today on


class MemberForm(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    name: Text
    role: Role = "Core member"
    email: Text  # the Google account they log in with


class MemberChange(MemberForm):
    """Only what changes. The rest is left out and keeps its value, so these defaults are never saved."""

    name: Text = ""
    email: Text = ""
