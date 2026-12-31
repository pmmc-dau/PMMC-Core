"""The connection to the Supabase database."""
from psycopg import Connection
from psycopg_pool import ConnectionPool

from app.core import config

# Start every change with these, or one that hangs keeps a connection from everyone else. "local" ends them with the
# change: Supabase's shared connections go to someone else after it, and may refuse limits set on the connection.
LIMITS = "set local lock_timeout = '5s'; set local statement_timeout = '10s'"


def check(connection: Connection) -> None:
    """Before a connection is used. When one is dead, so are the waiting ones: trying each would take many seconds."""
    try:
        ConnectionPool.check_connection(connection)
    except Exception:
        pool.drain()
        raise


pool = ConnectionPool(
    config.DATABASE_URL,
    kwargs={
        # Separate from the address, so any character works in the password.
        "password": config.DATABASE_PASSWORD,
        "connect_timeout": 5,
        # Gives up on a line that went silent. Only Linux knows tcp_user_timeout (in ms), which is where the server runs.
        "tcp_user_timeout": 10000,
        "keepalives_idle": 30,
        # Supabase's shared connections cannot keep prepared queries.
        "prepare_threshold": None,
        # Each trip to the database takes ~20 ms. Reading in a transaction adds two more (begin, commit),
        # so only saving() and the few other writers open one.
        "autocommit": True,
    },
    min_size=1,  # one connection stays open, so no request waits ~1 second to connect
    max_size=5,
    timeout=8,
    # Stop retrying quickly: Supabase can block an address after repeated wrong passwords.
    reconnect_timeout=1,
    check=check,
    open=False,
)
