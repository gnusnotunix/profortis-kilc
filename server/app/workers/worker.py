from celery import Celery
# from celery.signals import worker_ready

from ..config import settings

celery_app = Celery(
    "profortis",
    broker=str(settings.redis_url),
    # include=["app.routers.signaling.turn_credentials", "app.ffmpeg"],
    include=["app.ffmpeg"],
)

celery_app.conf.beat_schedule = {
    # # metered: rotate every 24h with a 48h lifetime so the old credential overlaps
    # "rotate-turn-credentials": {
    #     "task": "turn.rotate_credentials",
    #     "schedule": 24 * 60 * 60,
    # },
    "sweep-recordings": {
        "task": "recordings.sweep",
        "schedule": 15 * 60,
    },
}


# @worker_ready.connect
# def _bootstrap_turn_credentials(sender, **_):
#     # don't wait 24h for the first credential; skipped if one already exists
#     sender.app.send_task("turn.rotate_credentials", kwargs={"only_if_missing": True})
