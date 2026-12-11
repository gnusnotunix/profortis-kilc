from typing import Annotated
import uuid, enum
from datetime import UTC, date, datetime, time
from sqlalchemy import (Uuid, String, Text, Integer, SmallInteger, BigInteger, Float, Date,
    DateTime, Time, Enum, ForeignKey, CheckConstraint, func)
from sqlalchemy.dialects.postgresql import JSONB, ARRAY
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy_utils import EmailType
from .db import Base

UUID_PK = Annotated[uuid.UUID, mapped_column(Uuid(as_uuid=True),
    primary_key=True, default=uuid.uuid4)]

CreatedAt = Annotated[datetime, mapped_column(DateTime(timezone=True),
    server_default=func.now())]

UpdatedAt = Annotated[datetime, mapped_column(DateTime(timezone=True),
    server_default=func.now(), onupdate=lambda: datetime.now(UTC))]

TZDateTime = DateTime(timezone=True)

def str_enum(cls: type[enum.StrEnum]) -> Enum:
    return Enum(cls, native_enum=False, length=32,
        values_callable=lambda e: [m.value for m in e])


class Role(enum.StrEnum):
    student = "student"
    expert = "expert"

class UserStatus(enum.StrEnum):
    pending = "pending_verification"
    active = "active"
    suspended = "suspended"
    deleted = "deleted"

class Locale(enum.StrEnum):
    kk = "kk"
    ru = "ru"
    en = "en"

class EducationStage(enum.StrEnum):
    school = "school"
    college = "college"
    university = "university"

class ConsentType(enum.StrEnum):
    terms = "terms"
    privacy = "privacy"
    recording = "recording"

class GrantedBy(enum.StrEnum):
    self_ = "self"
    guardian = "guardian"

class ExpertStatus(enum.StrEnum):
    pending = "pending"
    approved = "approved"
    suspended = "suspended"

class ExceptionKind(enum.StrEnum):
    time_off = "time_off"
    extra_slot = "extra_slot"

class SubscriptionStatus(enum.StrEnum):
    pending_payment = "pending_payment"
    active = "active"
    cancelled = "cancelled"
    expired = "expired"

class LessonKind(enum.StrEnum):
    intro = "intro"
    regular = "regular"

class LessonStatus(enum.StrEnum):
    scheduled = "scheduled"
    in_progress = "in_progress"
    completed = "completed"
    failed_technical = "failed_technical"
    cancelled_by_student = "cancelled_by_student"
    cancelled_by_expert = "cancelled_by_expert"
    no_show_student = "no_show_student"
    no_show_expert = "no_show_expert"

class VideoMode(enum.StrEnum):
    platform = "platform"
    zoom = "zoom"

class PaymentStatus(enum.StrEnum):
    created = "created"
    pending = "pending"
    succeeded = "succeeded"
    failed = "failed"
    cancelled = "cancelled"

class MaterialKind(enum.StrEnum):
    file = "file"
    link = "link"

class ReviewStatus(enum.StrEnum):
    visible = "visible"
    hidden = "hidden"

class IssueCategory(enum.StrEnum):
    safety = "safety"
    conduct = "conduct"
    quality = "quality"
    payment = "payment"
    refund = "refund"
    technical = "technical"
    other = "other"

class IssueStatus(enum.StrEnum):
    open = "open"
    in_review = "in_review"
    resolved = "resolved"
    dismissed = "dismissed"

class RecordingStatus(enum.StrEnum):
    recording = "recording"
    finalizing = "finalizing"
    ready = "ready"
    partial = "partial"
    failed = "failed"
    deleted = "deleted"


class User(Base):
    __tablename__ = "users"
    __table_args__ = (
        CheckConstraint(
            "email IS NOT NULL OR phone IS NOT NULL",
            name="ck_user_email_or_phone"
        ),
    )
    id: Mapped[UUID_PK]
    role: Mapped[Role] = mapped_column(str_enum(Role))
    email: Mapped[str | None] = mapped_column(EmailType(length=254), unique=True)
    phone: Mapped[str | None] = mapped_column(String(20), unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    status: Mapped[UserStatus] = mapped_column(str_enum(UserStatus), default=UserStatus.pending)
    timezone: Mapped[str] = mapped_column(String(64))
    locale: Mapped[Locale] = mapped_column(str_enum(Locale))
    created_at: Mapped[CreatedAt]
    updated_at: Mapped[UpdatedAt]


class StudentProfile(Base):
    __tablename__ = "student_profiles"
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), primary_key=True)
    full_name: Mapped[str] = mapped_column(String(200))
    display_name: Mapped[str] = mapped_column(String(100))
    date_of_birth: Mapped[date] = mapped_column(Date)
    education_stage: Mapped[EducationStage] = mapped_column(str_enum(EducationStage))
    grade_or_year: Mapped[str] = mapped_column(String(32))
    # required under 18, enforced on input
    guardian_name: Mapped[str | None] = mapped_column(String(200))
    guardian_phone: Mapped[str | None] = mapped_column(String(20))
    guardian_email: Mapped[str | None] = mapped_column(EmailType(length=254))
    created_at: Mapped[CreatedAt]
    updated_at: Mapped[UpdatedAt]


class Consent(Base):
    __tablename__ = "consents"
    id: Mapped[UUID_PK]
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), index=True)
    type: Mapped[ConsentType] = mapped_column(str_enum(ConsentType))
    # only for recording consent
    lesson_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("lessons.id"), index=True)
    granted_by: Mapped[GrantedBy] = mapped_column(str_enum(GrantedBy))
    text_version: Mapped[str] = mapped_column(String(32))
    granted_at: Mapped[datetime] = mapped_column(TZDateTime)
    withdrawn_at: Mapped[datetime | None] = mapped_column(TZDateTime)
    created_at: Mapped[CreatedAt]
    updated_at: Mapped[UpdatedAt]


class Profession(Base):
    __tablename__ = "professions"
    id: Mapped[UUID_PK]
    slug: Mapped[str] = mapped_column(String(100), unique=True)
    title: Mapped[str] = mapped_column(String(200))
    translations: Mapped[dict] = mapped_column(JSONB, default=dict)
    is_active: Mapped[bool] = mapped_column(default=True)
    created_at: Mapped[CreatedAt]
    updated_at: Mapped[UpdatedAt]


class ExpertProfile(Base):
    __tablename__ = "expert_profiles"
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), primary_key=True)
    full_name: Mapped[str] = mapped_column(String(200))
    display_name: Mapped[str] = mapped_column(String(100))
    photo_url: Mapped[str | None] = mapped_column(String(2048))
    headline: Mapped[str] = mapped_column(String(200))
    description: Mapped[str] = mapped_column(Text)
    education: Mapped[str] = mapped_column(Text)
    years_experience: Mapped[int] = mapped_column(SmallInteger)
    languages: Mapped[list[str]] = mapped_column(ARRAY(String(8)), default=list)
    status: Mapped[ExpertStatus] = mapped_column(str_enum(ExpertStatus), default=ExpertStatus.approved)
    rating_avg: Mapped[float] = mapped_column(Float, default=0.0)
    rating_count: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[CreatedAt]
    updated_at: Mapped[UpdatedAt]


class ExpertProfession(Base):
    __tablename__ = "expert_professions"
    expert_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), primary_key=True)
    profession_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("professions.id"),
        primary_key=True, index=True)
    created_at: Mapped[CreatedAt]
    updated_at: Mapped[UpdatedAt]


class AvailabilityRule(Base):
    __tablename__ = "availability_rules"
    __table_args__ = (
        CheckConstraint("weekday BETWEEN 0 AND 6", name="ck_availability_rule_weekday"),
    )
    id: Mapped[UUID_PK]
    expert_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), index=True)
    weekday: Mapped[int] = mapped_column(SmallInteger)  # 0 = monday
    start_time: Mapped[time] = mapped_column(Time)
    end_time: Mapped[time] = mapped_column(Time)
    created_at: Mapped[CreatedAt]
    updated_at: Mapped[UpdatedAt]


class AvailabilityException(Base):
    __tablename__ = "availability_exceptions"
    id: Mapped[UUID_PK]
    expert_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), index=True)
    start_at: Mapped[datetime] = mapped_column(TZDateTime)
    end_at: Mapped[datetime] = mapped_column(TZDateTime)
    kind: Mapped[ExceptionKind] = mapped_column(str_enum(ExceptionKind))
    created_at: Mapped[CreatedAt]
    updated_at: Mapped[UpdatedAt]


class Plan(Base):
    __tablename__ = "plans"
    id: Mapped[UUID_PK]
    name: Mapped[str] = mapped_column(String(200))
    period_days: Mapped[int] = mapped_column(Integer)
    lessons_included: Mapped[int] = mapped_column(Integer)
    lesson_minutes: Mapped[int] = mapped_column(Integer)
    price_minor: Mapped[int] = mapped_column(BigInteger)
    currency: Mapped[str] = mapped_column(String(3), default="KZT")
    is_active: Mapped[bool] = mapped_column(default=True)
    created_at: Mapped[CreatedAt]
    updated_at: Mapped[UpdatedAt]


class Subscription(Base):
    __tablename__ = "subscriptions"
    id: Mapped[UUID_PK]
    student_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), index=True)
    expert_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), index=True)
    plan_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("plans.id"))
    status: Mapped[SubscriptionStatus] = mapped_column(str_enum(SubscriptionStatus),
        default=SubscriptionStatus.pending_payment)
    lessons_total: Mapped[int] = mapped_column(Integer)
    price_minor: Mapped[int] = mapped_column(BigInteger)
    commission_bps: Mapped[int] = mapped_column(Integer)
    # empty until paid
    starts_at: Mapped[datetime | None] = mapped_column(TZDateTime)
    ends_at: Mapped[datetime | None] = mapped_column(TZDateTime)
    created_at: Mapped[CreatedAt]
    updated_at: Mapped[UpdatedAt]


class Lesson(Base):
    __tablename__ = "lessons"
    id: Mapped[UUID_PK]
    student_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), index=True)
    expert_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), index=True)
    # empty for the free intro lesson
    subscription_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("subscriptions.id"),
        index=True)
    kind: Mapped[LessonKind] = mapped_column(str_enum(LessonKind))
    start_at: Mapped[datetime] = mapped_column(TZDateTime)
    end_at: Mapped[datetime] = mapped_column(TZDateTime)
    status: Mapped[LessonStatus] = mapped_column(str_enum(LessonStatus),
        default=LessonStatus.scheduled)
    video_mode: Mapped[VideoMode] = mapped_column(str_enum(VideoMode), default=VideoMode.platform)
    zoom_join_url: Mapped[str | None] = mapped_column(String(2048))
    room_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), default=uuid.uuid4)
    student_connected_seconds: Mapped[int] = mapped_column(Integer, default=0)
    expert_connected_seconds: Mapped[int] = mapped_column(Integer, default=0)
    cancelled_at: Mapped[datetime | None] = mapped_column(TZDateTime)
    cancel_reason: Mapped[str | None] = mapped_column(Text)
    reschedule_count: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    created_at: Mapped[CreatedAt]
    updated_at: Mapped[UpdatedAt]


class Payment(Base):
    __tablename__ = "payments"
    id: Mapped[UUID_PK]
    student_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), index=True)
    subscription_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("subscriptions.id"), index=True)
    amount_minor: Mapped[int] = mapped_column(BigInteger)
    currency: Mapped[str] = mapped_column(String(3), default="KZT")
    status: Mapped[PaymentStatus] = mapped_column(str_enum(PaymentStatus),
        default=PaymentStatus.created)
    is_mock: Mapped[bool]
    checkout_url: Mapped[str | None] = mapped_column(String(2048))
    expires_at: Mapped[datetime | None] = mapped_column(TZDateTime)
    paid_at: Mapped[datetime | None] = mapped_column(TZDateTime)
    created_at: Mapped[CreatedAt]
    updated_at: Mapped[UpdatedAt]


class LessonSettlement(Base):
    __tablename__ = "lesson_settlements"
    lesson_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("lessons.id"), primary_key=True)
    expert_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), index=True)
    gross_minor: Mapped[int] = mapped_column(BigInteger)
    commission_minor: Mapped[int] = mapped_column(BigInteger)
    expert_share_minor: Mapped[int] = mapped_column(BigInteger)
    created_at: Mapped[CreatedAt]
    updated_at: Mapped[UpdatedAt]


class Material(Base):
    __tablename__ = "materials"
    id: Mapped[UUID_PK]
    expert_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), index=True)
    title: Mapped[str] = mapped_column(String(200))
    kind: Mapped[MaterialKind] = mapped_column(str_enum(MaterialKind))
    file_key: Mapped[str | None] = mapped_column(String(1024))
    url: Mapped[str | None] = mapped_column(String(2048))
    mime_type: Mapped[str | None] = mapped_column(String(255))
    size_bytes: Mapped[int | None] = mapped_column(BigInteger)
    created_at: Mapped[CreatedAt]
    updated_at: Mapped[UpdatedAt]


class MaterialShare(Base):
    __tablename__ = "material_shares"
    material_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("materials.id", ondelete="CASCADE"), primary_key=True)
    student_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"),
        primary_key=True, index=True)
    created_at: Mapped[CreatedAt]
    updated_at: Mapped[UpdatedAt]


class Review(Base):
    __tablename__ = "reviews"
    __table_args__ = (
        CheckConstraint("rating BETWEEN 1 AND 5", name="ck_review_rating"),
    )
    id: Mapped[UUID_PK]
    lesson_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("lessons.id"), unique=True)
    student_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), index=True)
    expert_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), index=True)
    rating: Mapped[int] = mapped_column(SmallInteger)
    text: Mapped[str | None] = mapped_column(Text)
    status: Mapped[ReviewStatus] = mapped_column(str_enum(ReviewStatus),
        default=ReviewStatus.visible)
    created_at: Mapped[CreatedAt]
    updated_at: Mapped[UpdatedAt]


class Issue(Base):
    __tablename__ = "issues"
    id: Mapped[UUID_PK]
    reporter_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), index=True)
    category: Mapped[IssueCategory] = mapped_column(str_enum(IssueCategory))
    lesson_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("lessons.id"), index=True)
    subject_user_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"))
    description: Mapped[str] = mapped_column(Text)
    status: Mapped[IssueStatus] = mapped_column(str_enum(IssueStatus), default=IssueStatus.open)
    created_at: Mapped[CreatedAt]
    updated_at: Mapped[UpdatedAt]


class Recording(Base):
    __tablename__ = "recordings"
    id: Mapped[UUID_PK]
    lesson_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("lessons.id"), index=True)
    student_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), index=True)
    status: Mapped[RecordingStatus] = mapped_column(str_enum(RecordingStatus),
        default=RecordingStatus.recording)
    duration_s: Mapped[int | None] = mapped_column(Integer)
    retention_until: Mapped[datetime | None] = mapped_column(TZDateTime)
    created_at: Mapped[CreatedAt]
    updated_at: Mapped[UpdatedAt]
