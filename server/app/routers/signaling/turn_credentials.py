import json
import time
from datetime import UTC, datetime

import aiohttp
from redis.asyncio import Redis

from ...config import settings
from ...errors import InternalError

CF_TURN_CACHE_KEY = "turn:cf:ice_servers"


def _is_placeholder_server(server: dict) -> bool:
    raw = json.dumps(server)
    return "<host>" in raw or "<username>" in raw or "<password>" in raw


def turn_servers() -> list[dict]:
    valid = [s for s in settings.turn_servers if not _is_placeholder_server(s)]
    if not valid:
        raise InternalError("TURN credentials are not available")
    return valid


async def get_turn_servers(
    redis: Redis, *, require_turn: bool = False
) -> tuple[list[dict], datetime | None]:
    key_id = settings.cf_turn_key_id.strip()
    api_token = settings.cf_turn_api_token.get_secret_value().strip()

    if key_id and api_token:
        now = int(time.time())
        cached_raw = await redis.get(CF_TURN_CACHE_KEY)
        if cached_raw:
            cached = json.loads(cached_raw)
            expires_at = int(cached.get("expires_at", 0))
            if expires_at > now + 300 and cached.get("ice_servers"):
                return cached["ice_servers"], datetime.fromtimestamp(expires_at, UTC)

        url = f"https://rtc.live.cloudflare.com/v1/turn/keys/{key_id}/credentials/generate-ice-servers"
        timeout = aiohttp.ClientTimeout(total=10)
        async with aiohttp.ClientSession(timeout=timeout) as http:
            async with http.post(
                url,
                headers={"Authorization": f"Bearer {api_token}"},
                json={"ttl": settings.cf_turn_ttl_seconds},
            ) as res:
                if res.status not in (200, 201):
                    body = await res.text()
                    raise InternalError(f"Cloudflare TURN error ({res.status}): {body}")
                payload = await res.json()

        raw_servers = payload.get("iceServers")
        if isinstance(raw_servers, dict):
            servers = [raw_servers]
        elif isinstance(raw_servers, list):
            servers = raw_servers
        else:
            servers = []

        if servers:
            expires_at = now + settings.cf_turn_ttl_seconds
            cache_ttl = max(60, min(settings.cf_turn_ttl_seconds - 300, 3600))
            await redis.set(
                CF_TURN_CACHE_KEY,
                json.dumps({"ice_servers": servers, "expires_at": expires_at}),
                ex=cache_ttl,
            )
            return servers, datetime.fromtimestamp(expires_at, UTC)

    valid_static = [s for s in settings.turn_servers if not _is_placeholder_server(s)]
    if valid_static:
        return valid_static, None

    if require_turn:
        raise InternalError("TURN credentials are not available")

    return [], None
