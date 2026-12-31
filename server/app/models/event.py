from datetime import date, datetime, time

from pydantic import BaseModel, ConfigDict

from app.models.fields import Day, Text, Venue
from app.models.member import Member


class EventDetails(BaseModel):
    """What the form sends and the site shows."""

    model_config = ConfigDict(str_strip_whitespace=True)

    name: str
    venue: str
    parent_event_id: int | None = None  # the fest it is part of
    starts_on: date
    ends_on: date
    start_time: time | None = None
    end_time: time | None = None  # on a one-day event, earlier than start_time means after midnight


class CoveringChange(BaseModel):
    """Who to add and who to remove, as member ids. Everyone else stays."""

    add: list[int] = []
    remove: list[int] = []


class EventForm(EventDetails):
    name: Text
    venue: Venue
    starts_on: Day
    ends_on: Day
    covering: list[int] | None = None  # member ids


class EventChange(EventForm):
    """Only what changes. The rest is left out and keeps its value, so these defaults are never saved."""

    name: Text = ""
    venue: Venue = ""
    starts_on: Day = date.min
    ends_on: Day = date.min
    covering: CoveringChange | None = None


class Event(EventDetails):
    id: int
    is_fest: bool  # it has events inside. The server sets it, see hold_events
    covering: list[Member]
    mailed_at: datetime | None


class Fest(BaseModel):
    """The fest an event is part of: enough to name its day."""

    name: str
    starts_on: date


class Clash(BaseModel):
    """Another event a member is covering at the same time."""

    event_id: int | None  # the event asked about, if it is saved
    member_id: int
    event: str  # the other one
    starts_on: date
    start_time: time | None
