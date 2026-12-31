"""Checks that a login is real. services/people.py decides who may come in."""
import jwt
from fastapi import HTTPException

from app.core import config

ISSUER = f"{config.SUPABASE_URL}/auth/v1"

# Supabase's public keys. They only check logins and cannot create them.
# Kept for a day; a login signed with a new key fetches them again at once.
keys = jwt.PyJWKClient(f"{ISSUER}/.well-known/jwks.json", timeout=5, lifespan=86400)


def google_login(token: str) -> tuple[str, str]:
    """The id and email of the user. services/people.py checks that the email is their Google account's."""
    try:
        claims = jwt.decode(
            token,
            keys.get_signing_key_from_jwt(token),
            algorithms=["ES256", "RS256"],
            audience="authenticated",
            issuer=ISSUER,
            leeway=30,
            options={"require": ["exp", "sub"]},
        )
    except jwt.PyJWKClientConnectionError:
        raise HTTPException(503, "Can't check logins right now")
    except jwt.ImmatureSignatureError:  # made in our future
        raise HTTPException(401, "The server's clock is wrong")
    except jwt.PyJWTError:
        raise HTTPException(401, "Log in again")
    if (claims.get("app_metadata") or {}).get("provider") != "google":
        raise HTTPException(403, "Log in with Google")
    email = claims.get("email") or ""
    if not email.isascii():  # some other letters turn into a, b or c in lower()
        raise HTTPException(403, "This account is not on the team list")
    return claims["sub"], email.lower()
