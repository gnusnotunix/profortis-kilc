from datetime import timedelta

from ..models import LessonStatus

COMMISSION_BPS = 3000
CURRENCY = "KZT"
FREE_CANCEL = timedelta(hours=24)
JOIN_WINDOW = timedelta(minutes=10)
TICKET_TTL = 30
LESSON_ENDING = timedelta(minutes=5)
MIN_LEAD = timedelta(hours=2)
MAX_RESCHEDULES = 2
LESSON_MINUTES = 45
SLOT_HORIZON = timedelta(days=14)
PAYMENT_TTL = timedelta(minutes=30)
IDEMPOTENCY_TTL = timedelta(hours=24)
RECORDING_TERMS_VERSION = "1"
RECORDING_RETENTION = timedelta(days=90)
SLICE_URL_TTL = 300
PLAYBACK_URL_TTL = 3600

BUSY_STATUSES = (LessonStatus.scheduled, LessonStatus.in_progress)
INTRO_TAKEN_STATUSES = (*BUSY_STATUSES, LessonStatus.completed, LessonStatus.no_show_student)
