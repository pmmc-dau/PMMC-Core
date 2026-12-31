"""Text and dates as people may send them. Only for what comes in: anything saved before still has to show."""
from datetime import date
from typing import Annotated

from pydantic import AfterValidator, StringConstraints


def text(longest: int):
    def check(value: str) -> str:
        if len(value) > longest:
            raise ValueError(f"Use at most {longest} letters")
        # Without anything to see, such as only a zero width space, it counts as empty.
        return value if any(letter.isprintable() and letter != " " for letter in value) else ""

    return Annotated[str, StringConstraints(strip_whitespace=True), AfterValidator(check)]


def check_day(value: date) -> date:
    if not 2000 <= value.year <= 2100:
        raise ValueError("Choose a date from 2000 to 2100")
    return value


Text = text(200)
Venue = text(500)  # room for a meeting link
Day = Annotated[date, AfterValidator(check_day)]
