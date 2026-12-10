import uuid, zoneinfo
from datetime import date, datetime, time, timedelta
from typing import Annotated, Literal

from pydantic import (AfterValidator, AwareDatetime, BaseModel, BeforeValidator, EmailStr,
    Field, StringConstraints, model_validator)

from .models import (ConsentType, EducationStage, ExceptionKind, GrantedBy, IssueCategory,
    IssueStatus, LessonKind, LessonStatus, Locale, MaterialKind, PaymentStatus,
    RecordingStatus, Role, SubscriptionStatus, UserStatus, VideoMode)


# field types

def _valid_timezone(value: str) -> str:
    if value not in zoneinfo.available_timezones():
        raise ValueError("unknown IANA timezone")
    return value

def _strip_phone(value):
    if isinstance(value, str):
        return value.translate(str.maketrans("", "", " -()"))
    return value

# normalise before saving, for a DRY-er approach
Email = Annotated[EmailStr, AfterValidator(str.lower)]
Phone = Annotated[str, BeforeValidator(_strip_phone), StringConstraints(pattern=r"^\+[1-9]\d{6,14}$")]
Timezone = Annotated[str, AfterValidator(_valid_timezone)]
Password = Annotated[str, StringConstraints(min_length=8, max_length=128)]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
DisplayName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
Rating = Annotated[int, Field(ge=1, le=5)]
Limit = Annotated[int, Field(ge=1, le=50)]


def _age(born: date) -> int:
    today = date.today()
    return today.year - born.year - ((today.month, today.day) < (born.month, born.day))


# shared shapes

class Page[T](BaseModel):
    items: list[T]
    next_cursor: str | None = None

class PageQuery(BaseModel):
    cursor: str | None = None
    limit: Limit = 20

class Money(BaseModel):
    amount_minor: int
    currency: str

class ExpertRef(BaseModel):
    id: uuid.UUID
    display_name: str

class StudentRef(BaseModel):
    display_name: str

class PlanRef(BaseModel):
    id: uuid.UUID
    name: str

class ProfessionRef(BaseModel):
    slug: str
    title: str


# account and login

class GuardianIn(BaseModel):
    name: Name
    phone: Phone
    email: Email

class ConsentIn(BaseModel):
    type: ConsentType
    granted_by: GrantedBy
    text_version: str = Field(max_length=32)

class StudentRegisterIn(BaseModel):
    full_name: Name
    display_name: DisplayName
    email: Email | None = None
    phone: Phone | None = None
    password: Password
    date_of_birth: date
    education_stage: EducationStage
    grade_or_year: int = Field(ge=1)
    timezone: Timezone
    locale: Locale
    consents: list[ConsentIn] = Field(default_factory=list)
    guardian: GuardianIn | None = None

    @model_validator(mode="after")
    def check_contacts_and_guardian(self):
        if self.email is None and self.phone is None:
            raise ValueError("email or phone is required")
        if _age(self.date_of_birth) < 18 and self.guardian is None:
            raise ValueError("guardian is required under 18")
        return self

# pending
class VerifyIn(BaseModel):
    email: Email
    code: str

# pending
class VerifyResendIn(BaseModel):
    email: Email

class LoginIn(BaseModel):
    identifier: str  
    password: str

# pending
class PasswordForgotIn(BaseModel):
    identifier: str

# pending
class PasswordResetIn(BaseModel):
    token: str
    password: Password

class UserOut(BaseModel):
    id: uuid.UUID
    role: Role
    status: UserStatus
    display_name: str

class TokenOut(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in: int
    user: UserOut

class MeOut(BaseModel):
    id: uuid.UUID
    role: Role
    status: UserStatus
    display_name: str
    timezone: str
    locale: Locale
    is_minor: bool | None = None  

class ConfigOut(BaseModel):
    payments_mode: Literal["mock", "live"]


# catalog
class ProfessionOut(BaseModel):
    id: uuid.UUID
    slug: str
    title: str
    translations: dict

class ExpertQuery(BaseModel):
    profession: str | None = None
    language: str | None = None
    min_years: int | None = Field(None, ge=0)
    min_rating: float | None = Field(None, ge=0, le=5)
    q: str | None = None
    available_from: AwareDatetime | None = None
    available_to: AwareDatetime | None = None
    sort: Literal["rating", "experience", "soonest"] | None = None
    cursor: str | None = None
    limit: Limit = 20

class ExpertCardOut(BaseModel):
    id: uuid.UUID
    display_name: str
    photo_url: str | None
    headline: str
    professions: list[ProfessionRef]
    years_experience: int
    languages: list[str]
    rating_avg: float
    rating_count: int
    next_available_at: datetime | None

class ExpertOut(BaseModel):
    id: uuid.UUID
    display_name: str
    photo_url: str | None
    headline: str
    description: str
    education: str
    professions: list[ProfessionRef]
    years_experience: int
    languages: list[str]
    rating_avg: float
    rating_count: int

class SlotQuery(BaseModel):
    from_: AwareDatetime = Field(alias="from")
    to: AwareDatetime
    kind: LessonKind

    @model_validator(mode="after")
    def check_range(self):
        if not timedelta(0) < self.to - self.from_ <= timedelta(days=14):
            raise ValueError("'to' must be after 'from', at most 14 days later")
        return self

# pending
class SlotOut(BaseModel):
    start_at: datetime
    end_at: datetime

class ReviewOut(BaseModel):
    rating: int
    text: str | None
    created_at: datetime
    student_label: str  

# pending
class PlanOut(BaseModel):
    id: uuid.UUID
    name: str
    period_days: int
    lessons_included: int
    lesson_minutes: int
    price: Money


# student
class StudentProfileIn(BaseModel):
    full_name: Name
    display_name: DisplayName
    education_stage: EducationStage
    grade_or_year: int = Field(ge=1)
    timezone: Timezone
    locale: Locale

class StudentProfileOut(BaseModel):
    full_name: str
    display_name: str
    education_stage: EducationStage
    grade_or_year: int
    timezone: str
    locale: Locale

class LessonQuery(BaseModel):
    status: LessonStatus | None = None
    from_: AwareDatetime | None = Field(None, alias="from")
    to: AwareDatetime | None = None
    cursor: str | None = None
    limit: Limit = 20

class LessonIn(BaseModel):
    expert_id: uuid.UUID
    start_at: AwareDatetime
    kind: LessonKind
    subscription_id: uuid.UUID | None = None

    @model_validator(mode="after")
    def check_subscription(self):
        if self.kind == LessonKind.regular and self.subscription_id is None:
            raise ValueError("subscription_id is required for a regular lesson")
        return self

class CancelPolicy(BaseModel):
    free_cancel_until: datetime
    would_forfeit_lesson_now: bool

class LessonOut(BaseModel):
    id: uuid.UUID
    kind: LessonKind
    status: LessonStatus
    start_at: datetime
    end_at: datetime
    expert: ExpertRef
    student: StudentRef
    video_mode: VideoMode
    can_join: bool
    join_opens_at: datetime
    cancel_policy: CancelPolicy

class SubscriptionOut(BaseModel):
    id: uuid.UUID
    status: SubscriptionStatus
    expert: ExpertRef
    plan: PlanRef
    price: Money
    lessons_total: int
    lessons_used: int
    lessons_scheduled: int
    lessons_remaining: int
    starts_at: datetime | None
    ends_at: datetime | None
    next_lesson_at: datetime | None

class CheckoutIn(BaseModel):
    plan_id: uuid.UUID
    expert_id: uuid.UUID

class CheckoutOut(BaseModel):
    subscription_id: uuid.UUID
    payment_id: uuid.UUID
    status: SubscriptionStatus
    is_mock: bool
    checkout_url: str
    expires_at: datetime

# pending
class PaymentOut(BaseModel):
    id: uuid.UUID
    subscription_id: uuid.UUID
    amount: Money
    status: PaymentStatus
    is_mock: bool
    created_at: datetime
    paid_at: datetime | None

# pending
class MaterialOut(BaseModel):
    id: uuid.UUID
    title: str
    kind: MaterialKind
    url: str | None  
    mime_type: str | None
    size_bytes: int | None
    created_at: datetime

# pending
class DownloadOut(BaseModel):
    url: str
    expires_at: datetime

class ReviewIn(BaseModel):
    lesson_id: uuid.UUID
    rating: Rating
    text: str | None = None

class IssueIn(BaseModel):
    category: IssueCategory
    description: str = Field(min_length=1)
    lesson_id: uuid.UUID | None = None

class IssueOut(BaseModel):
    id: uuid.UUID
    category: IssueCategory
    description: str
    lesson_id: uuid.UUID | None
    status: IssueStatus
    created_at: datetime


# recording
class RecordingIn(BaseModel):
    granted_by: GrantedBy

class RecordingCreatedOut(BaseModel):
    recording_id: uuid.UUID

# pending
class RecordingOut(BaseModel):
    id: uuid.UUID
    lesson_id: uuid.UUID
    status: RecordingStatus
    duration_s: int | None
    retention_until: datetime | None
    created_at: datetime


# lessons
class LessonCancelIn(BaseModel):
    reason: str

# pending
class LessonCancelOut(BaseModel):
    lesson_returned: bool  

class LessonRescheduleIn(BaseModel):
    new_start_at: AwareDatetime


# 4.5 expert

# pending
class ExpertProfileIn(BaseModel):
    headline: str = Field(min_length=1, max_length=200)
    description: str
    education: str
    languages: list[Annotated[str, StringConstraints(min_length=2, max_length=8)]]
    professions: list[str]  # slugs

class ExpertProfileOut(BaseModel):
    headline: str
    description: str
    education: str
    languages: list[str]
    professions: list[ProfessionRef]

class AvailabilityRuleItem(BaseModel):
    weekday: int = Field(ge=0, le=6) 
    start_time: time
    end_time: time

    @model_validator(mode="after")
    def check_order(self):
        if self.end_time <= self.start_time:
            raise ValueError("end_time must be after start_time")
        return self

# pending
class AvailabilityIn(BaseModel):
    rules: list[AvailabilityRuleItem]

# pending
class AvailabilityOut(BaseModel):
    rules: list[AvailabilityRuleItem]

class AvailabilityExceptionIn(BaseModel):
    start_at: AwareDatetime
    end_at: AwareDatetime
    kind: ExceptionKind

    @model_validator(mode="after")
    def check_order(self):
        if self.end_at <= self.start_at:
            raise ValueError("end_at must be after start_at")
        return self

class AvailabilityExceptionOut(BaseModel):
    id: uuid.UUID
    start_at: datetime
    end_at: datetime
    kind: ExceptionKind

# pending
class ExpertStudentOut(BaseModel):
    id: uuid.UUID
    display_name: str
    education_stage: EducationStage
    grade_or_year: int

# pending
class ExpertStudentDetailOut(BaseModel):
    id: uuid.UUID
    display_name: str
    education_stage: EducationStage
    grade_or_year: int
    subscription: SubscriptionOut | None
    lessons: list[LessonOut]

# pending
class UploadUrlIn(BaseModel):
    mime_type: str
    size_bytes: int = Field(gt=0)

# pending
class UploadUrlOut(BaseModel):
    upload_url: str
    file_key: str

class MaterialIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    kind: MaterialKind
    file_key: str | None = Field(None, max_length=1024)
    url: str | None = Field(None, max_length=2048, pattern=r"^https?://")
    mime_type: str | None = Field(None, max_length=255)
    size_bytes: int | None = Field(None, gt=0)

    @model_validator(mode="after")
    def check_source(self):
        if self.kind == MaterialKind.file and self.file_key is None:
            raise ValueError("file_key is required for a file")
        if self.kind == MaterialKind.link and self.url is None:
            raise ValueError("url is required for a link")
        return self

class MaterialSharesIn(BaseModel):
    student_ids: list[uuid.UUID]

class EarningsOut(BaseModel):
    currency: str
    total_earned_minor: int
    lessons_count: int

# pending
class EarningsLessonOut(BaseModel):
    lesson_id: uuid.UUID
    gross: Money
    commission: Money
    expert_share: Money


# mock payments
class MockResolveIn(BaseModel):
    outcome: Literal["succeeded", "failed", "cancelled"]
