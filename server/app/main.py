"""Starts the server and connects the routes. Every address starts with /api."""
from contextlib import asynccontextmanager

import psycopg
from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.core import database
from app.routes import backup, cards, deleted, equipment, events, folders, health, me, members, old_events, pictures, work


@asynccontextmanager
async def lifespan(app):
    with database.pool:
        yield


app = FastAPI(title="PMMC team site", openapi_url=None, redirect_slashes=False, lifespan=lifespan)
for feature in (health, me, events, members, cards, folders, work, old_events, equipment, deleted, backup, pictures):
    app.include_router(feature.router, prefix="/api")


@app.middleware("http")
async def keep_nothing(request, call_next):
    """The browser must not show the last person's data to whoever logs in next."""
    answer = await call_next(request)
    answer.headers["Cache-Control"] = "no-store"
    return answer


@app.exception_handler(RequestValidationError)
def wrong_input(request, problem):
    """Our own messages (see models/fields.py), or a general one. Never repeats the input: some of it can't be sent back."""
    ours = [str(error["ctx"]["error"]) for error in problem.errors() if error["type"] == "value_error"]
    return JSONResponse({"detail": ours[0] if ours else "Check what you typed"}, 422)


@app.exception_handler(psycopg.DataError)
def value_refused(request, problem):
    return JSONResponse({"detail": "Check what you typed"}, 422)


@app.exception_handler(psycopg.OperationalError)
def database_problem(request, problem):
    return JSONResponse({"detail": "Can't reach the database"}, 503)
