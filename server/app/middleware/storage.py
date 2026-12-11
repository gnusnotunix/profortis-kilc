import uuid

import boto3
from botocore.config import Config

from ..config import settings

ENDPOINT, _, BUCKET = (
    settings.bucket_api.rstrip("/").rpartition("/")
    if settings.bucket_api
    else ("", "", "")
)
CONTENT_TYPE = "video/webm"

s3 = boto3.client(
    "s3",
    endpoint_url=ENDPOINT or None,
    region_name="auto",
    aws_access_key_id=settings.bucket_access_key_id,
    aws_secret_access_key=settings.bucket_secret_access_key.get_secret_value(),
    config=Config(signature_version="s3v4", request_checksum_calculation="when_required",
        response_checksum_validation="when_required"),
)


def slice_prefix(recording_id: uuid.UUID | str) -> str:
    return f"recordings/{recording_id}/slices/"

def slice_key(recording_id: uuid.UUID, part: int, index: int) -> str:
    return f"{slice_prefix(recording_id)}{part:013d}-{index:06d}.webm"

def recording_key(recording_id: uuid.UUID | str) -> str:
    return f"recordings/{recording_id}.webm"
