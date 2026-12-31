from pydantic import BaseModel, ConfigDict, Field

from app.models.fields import Day, Text


class OldEventForm(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    name: Text
    date: Day
    drive_ids: list[int] = Field(min_length=1)  # more than one when there are copies
