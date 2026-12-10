from ...config import settings
from ...errors import InternalError


def turn_servers() -> list[dict]:
    if not settings.turn_servers:
        raise InternalError("TURN credentials are not available")
    return settings.turn_servers


# import asyncio
# import json
# import time
# from datetime import UTC, datetime

# import aiohttp
# from redis.asyncio import Redis

# from ...config import settings
# from ...errors import InternalError
# from ...worker import celery_app


# # interaction with the official Metered REST API

# CREDENTIAL_ENDPOINT = f"{settings.metered_url.rstrip('/')}/api/v1/turn/credential"
# ICE_SERVERS_ENDPOINT = f"{settings.metered_url.rstrip('/')}/api/v1/turn/credentials"
# EXPIRY_SECONDS = settings.metered_expiry_hours * 60 * 60
# PROPAGATION_SECONDS = 120
# LABEL = "rotating"
# CURRENT_KEY=settings.current_key
# PREVIOUS_KEY=settings.previous_key


# async def _create_credential(http: aiohttp.ClientSession) -> dict:
#     async with http.post(
#         CREDENTIAL_ENDPOINT,
#         params={"secretKey": settings.metered_secret_key},
#         json={"expiryInSeconds": EXPIRY_SECONDS, "label": LABEL},
#     ) as res:
#         if res.status != 200:
#             raise RuntimeError(f"metered create credential {res.status}: {await res.text()}")
#         return await res.json()


# async def _fetch_ice_servers(http: aiohttp.ClientSession, api_key: str) -> list[dict]:
#     async with http.get(ICE_SERVERS_ENDPOINT, params={"apiKey": api_key}) as res:
#         if res.status != 200:
#             raise RuntimeError(f"metered ice servers {res.status}: {await res.text()}")
#         return [server for server in await res.json() if "credential" in server]


# async def _delete_credential(http: aiohttp.ClientSession, username: str) -> None:
#     # delete by username
#     async with http.delete(
#         CREDENTIAL_ENDPOINT,
#         params={"secretKey": settings.metered_secret_key},
#         json={"username": username},
#     ) as res:
#         # 400 not found if expired
#         if res.status not in (200, 400):
#             raise RuntimeError(f"metered delete credential {res.status}: {await res.text()}")


# async def rotate_turn_credentials(redis: Redis) -> dict:
#     async with aiohttp.ClientSession() as http:
#         credential = await _create_credential(http)
#         ice_servers = await _fetch_ice_servers(http, credential["apiKey"])

#         stale_username = await redis.hget(PREVIOUS_KEY, "username")
#         has_outgoing = await redis.exists(CURRENT_KEY)

#         async with redis.pipeline(transaction=True) as pipe:
#             pipe.delete(PREVIOUS_KEY)
#             if has_outgoing:
#                 pipe.rename(CURRENT_KEY, PREVIOUS_KEY)
#             pipe.hset(CURRENT_KEY, mapping={
#                 "username": credential["username"],
#                 "apiKey": credential["apiKey"],
#                 "ice_servers": json.dumps(ice_servers),
#                 "created_at": int(time.time()),
#             })
#             pipe.expire(CURRENT_KEY, EXPIRY_SECONDS)
#             await pipe.execute()

#         if isinstance(stale_username, str):
#             await _delete_credential(http, stale_username)

#     return credential


# async def turn_servers(redis: Redis) -> tuple[list[dict], datetime]:
#     current = await redis.hgetall(CURRENT_KEY)
#     previous = await redis.hgetall(PREVIOUS_KEY)
#     fresh = bool(current) and int(current["created_at"]) > time.time() - PROPAGATION_SECONDS
#     for credential in (previous, current) if fresh else (current, previous):
#         if "ice_servers" in credential:
#             expires_at = int(credential["created_at"]) + EXPIRY_SECONDS
#             return json.loads(credential["ice_servers"]), datetime.fromtimestamp(expires_at, UTC)
#     raise InternalError("TURN credentials are not available")


# async def _run(only_if_missing: bool) -> None:
#     redis = Redis.from_url(str(settings.redis_url), decode_responses=True)
#     try:
#         if only_if_missing and await redis.hexists(CURRENT_KEY, "ice_servers"):
#             return
#         await rotate_turn_credentials(redis)
#     finally:
#         await redis.aclose()


# @celery_app.task(name="turn.rotate_credentials")
# def rotate_turn_credentials_task(only_if_missing: bool = False) -> None:
#     asyncio.run(_run(only_if_missing))
