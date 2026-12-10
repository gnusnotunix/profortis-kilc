import logging
from http import HTTPStatus
from typing import Any

from fastapi import FastAPI, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from sqlalchemy.exc import DBAPIError
from starlette.exceptions import HTTPException as StarletteHTTPException

logger = logging.getLogger(__name__)


# data model for exception handlers
class ErrorBody(BaseModel):
    code: str
    message: str
    details: dict[str, Any] = Field(default_factory=dict)


# base
class AppError(Exception):
    status_code: int = 500
    code: str = "internal_error"
    message: str = "Internal server error"

    def __init__(self,
        message: str | None = None,
        details: dict[str, Any] | None = None,
        headers: dict[str, str] | None = None,
    ):
        self.message = message or type(self).message
        self.details = details or {}
        self.headers = headers
        super().__init__(self.message)


# grouping errors based on status codes

class AuthError(AppError):
    status_code = 401


class AccessDeniedError(AppError):
    status_code = 403


class ConflictError(AppError):
    status_code = 409


class RuleViolationError(AppError):
    status_code = 422


# 400
class InvalidRequest(AppError):
    status_code = 400
    code = "validation_error"
    message = "Request contains invalid fields"


# 401
class Unauthorized(AuthError):
    code = "unauthorized"
    message = "Authentication required"


class TokenExpired(AuthError):
    code = "token_expired"
    message = "Access token has expired"


# 403
class Forbidden(AccessDeniedError):
    code = "forbidden"
    message = "You are not allowed to perform this action"


class AccountSuspended(AccessDeniedError):
    code = "account_suspended"
    message = "Account is suspended"


class VerificationRequired(AccessDeniedError):
    code = "verification_required"
    message = "Account verification is required"


# 404
class NotFound(AppError):
    status_code = 404
    code = "not_found"
    message = "Resource not found"


# 405
class MethodNotAllowed(AppError):
    status_code = 405
    code = "method_not_allowed"
    message = "Method not allowed"


# 409
class SlotUnavailable(ConflictError):
    code = "slot_unavailable"
    message = "This time slot is no longer available"


class NoLessonsLeft(ConflictError):
    code = "no_lessons_left"
    message = "No lessons left in this subscription"


class SubscriptionInactive(ConflictError):
    code = "subscription_inactive"
    message = "Subscription is not active"


class AlreadySubscribed(ConflictError):
    code = "already_subscribed"
    message = "You already have an active subscription with this expert"


class AlreadyBookedIntro(ConflictError):
    code = "already_booked_intro"
    message = "Intro lesson with this expert has already been booked"


class DuplicateRequest(ConflictError):
    code = "duplicate_request"
    message = "This request has already been processed"


class LegalHold(ConflictError):
    code = "legal_hold"
    message = "Resource is under legal hold and cannot be deleted"


# 422
class OutsideBookingWindow(RuleViolationError):
    code = "outside_booking_window"
    message = "Requested time is outside the booking window"


class OutsideJoinWindow(RuleViolationError):
    code = "outside_join_window"
    message = "Lesson cannot be joined at this time"


class ConsentRequired(RuleViolationError):
    code = "consent_required"
    message = "Required consents were not given"


# 429
class RateLimited(AppError):
    status_code = 429
    code = "rate_limited"
    message = "Too many requests"

    def __init__(self, retry_after: int, message: str | None = None,
                 details: dict[str, Any] | None = None):
        super().__init__(
            message,
            details={"retry_after": retry_after, **(details or {})},
            headers={"Retry-After": str(retry_after)},
        )


# 500
class InternalError(AppError):
    pass


# Handlers

# framework-raised HTTP errors (unknown route, wrong method, auth scheme
# rejecting a missing header, etc) mapped onto the classes above, so they
# carry the same codes and messages as errors raised through code
_HTTP_STATUS_ERRORS: dict[int, type[AppError]] = {
    400: InvalidRequest,
    401: Unauthorized,
    403: Forbidden,
    404: NotFound,
    405: MethodNotAllowed,
}


def _from_http_exception(exc: StarletteHTTPException) -> AppError:
    headers = getattr(exc, "headers", None)
    error_class = _HTTP_STATUS_ERRORS.get(exc.status_code)
    if error_class is not None:
        return error_class(headers=headers)
    if exc.status_code == 429:
        retry_after = (headers or {}).get("Retry-After", "")
        if retry_after.isdigit():
            return RateLimited(int(retry_after))
    error = AppError(headers=headers)
    error.status_code = exc.status_code
    try:
        status = HTTPStatus(exc.status_code)
        error.code, error.message = status.name.lower(), status.phrase
    except ValueError:
        pass
    return error


def _from_validation_error(exc: RequestValidationError) -> InvalidRequest:
    fields = []
    for err in exc.errors():
        loc = [str(part) for part in err.get("loc", ())]
        fields.append({
            "in": loc[0] if loc else None,
            "field": ".".join(loc[1:]) or (loc[0] if loc else None),
            "message": err.get("msg", ""),
            "type": err.get("type", ""),
        })
    return InvalidRequest(details={"fields": fields})


def _render(error: AppError) -> JSONResponse:
    body = ErrorBody(
        code=error.code, message=error.message, details=error.details,
    )
    return JSONResponse(
        status_code=error.status_code,
        content=jsonable_encoder({"error": body}),
        headers=error.headers,
    )


async def _app_error_handler(request: Request, exc: AppError) -> JSONResponse:
    return _render(exc)


async def _validation_error_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    return _render(_from_validation_error(exc))


async def _http_exception_handler(request: Request, exc: StarletteHTTPException) -> JSONResponse:
    return _render(_from_http_exception(exc))


async def _unhandled_error_handler(request: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return _render(InternalError())


async def _database_error_handler(request: Request, exc: DBAPIError) -> JSONResponse:
    if (getattr(exc.orig, "sqlstate", None) or "").startswith("22"):
        return _render(InvalidRequest())
    return await _unhandled_error_handler(request, exc)


def register_exception_handlers(app: FastAPI) -> None:
    app.add_exception_handler(DBAPIError, _database_error_handler)
    app.add_exception_handler(AppError, _app_error_handler)
    app.add_exception_handler(RequestValidationError, _validation_error_handler)
    app.add_exception_handler(StarletteHTTPException, _http_exception_handler)
    app.add_exception_handler(Exception, _unhandled_error_handler)
