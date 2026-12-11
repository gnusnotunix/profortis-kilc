import uuid
from datetime import UTC, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Query
from sqlalchemy import or_, select

from ..config import settings
from ..deps import CurrentUser, SessionDep
from ..errors import NotFound
from ..models import ExpertProfession, ExpertProfile, LessonKind, Plan, Profession
from ..middleware.rules import LESSON_MINUTES, SLOT_HORIZON
from ..schemas import (ConfigOut, ExpertCardOut, ExpertOut, ExpertQuery, Money, Page, PageQuery,
    PlanOut, ProfessionOut, ReviewOut, SlotOut, SlotQuery)
from ..middleware.services import (active_subscription, cut_page, decode_cursor, get_visible_expert,
    list_reviews, paginate, professions_by_expert, visible_experts)
from ..middleware.slots import free_slots, load_schedules

router = APIRouter(tags=["catalog"])


@router.get("/config", response_model=ConfigOut, status_code=200)
async def get_config():
    return ConfigOut(payments_mode=settings.payments_mode)

@router.get("/professions", response_model=Page[ProfessionOut], status_code=200)
async def get_professions(query: Annotated[PageQuery, Query()], session: SessionDep):
    professions, cursor = await paginate(session, select(Profession)
        .where(Profession.is_active).order_by(Profession.title, Profession.id), query)
    items = [ProfessionOut(id=p.id, slug=p.slug, title=p.title, translations=p.translations)
        for p in professions]
    return Page(items=items, next_cursor=cursor)

@router.get("/plans", response_model=Page[PlanOut], status_code=200)
async def get_plans(query: Annotated[PageQuery, Query()], session: SessionDep):
    plans, cursor = await paginate(session, select(Plan)
        .where(Plan.is_active).order_by(Plan.price_minor, Plan.id), query)
    items = [
        PlanOut(id=p.id, name=p.name, period_days=p.period_days,
            lessons_included=p.lessons_included, lesson_minutes=p.lesson_minutes,
            price=Money(amount_minor=p.price_minor, currency=p.currency))
        for p in plans
    ]
    return Page(items=items, next_cursor=cursor)


async def search_experts(session: SessionDep, query: ExpertQuery) -> Page[ExpertCardOut]:
    stmt = visible_experts()
    if query.profession:
        stmt = stmt.where(ExpertProfile.user_id.in_(
            select(ExpertProfession.expert_id)
            .join(Profession, Profession.id == ExpertProfession.profession_id)
            .where(Profession.slug == query.profession, Profession.is_active)))
    if query.language:
        stmt = stmt.where(ExpertProfile.languages.contains([query.language]))
    if query.min_years is not None:
        stmt = stmt.where(ExpertProfile.years_experience >= query.min_years)
    if query.min_rating is not None:
        stmt = stmt.where(ExpertProfile.rating_avg >= query.min_rating)
    if query.q:
        stmt = stmt.where(or_(
            ExpertProfile.display_name.icontains(query.q, autoescape=True),
            ExpertProfile.headline.icontains(query.q, autoescape=True),
            ExpertProfile.description.icontains(query.q, autoescape=True),
        ))
    first = (ExpertProfile.years_experience if query.sort == "experience"
        else ExpertProfile.rating_avg)
    experts = list(await session.scalars(stmt.order_by(
        first.desc(), ExpertProfile.rating_count.desc(), ExpertProfile.user_id)))
    ids = [e.user_id for e in experts]

    now = datetime.now(UTC)
    schedules = await load_schedules(session, ids, now, now + SLOT_HORIZON)
    next_slots = {
        i: next(iter(free_slots(schedules[i], now, now + SLOT_HORIZON, LESSON_MINUTES, now)), None)
        for i in ids
    }

    if query.available_from or query.available_to:
        start = query.available_from or now
        end = min(query.available_to or start + SLOT_HORIZON, start + SLOT_HORIZON)
        in_range = await load_schedules(session, ids, start, end)
        experts = [e for e in experts
            if free_slots(in_range[e.user_id], start, end, LESSON_MINUTES, now)]
    if query.sort == "soonest":
        latest = datetime.max.replace(tzinfo=UTC) - timedelta(days=1)
        experts.sort(key=lambda e: next_slots[e.user_id] or latest)

    offset = decode_cursor(query.cursor)
    page, cursor = cut_page(experts[offset:offset + query.limit + 1], offset, query.limit)
    professions = await professions_by_expert(session, [e.user_id for e in page])
    items = [
        ExpertCardOut(id=e.user_id, display_name=e.display_name, photo_url=e.photo_url,
            headline=e.headline, professions=professions[e.user_id],
            years_experience=e.years_experience, languages=e.languages,
            rating_avg=e.rating_avg, rating_count=e.rating_count,
            next_available_at=next_slots[e.user_id])
        for e in page
    ]
    return Page(items=items, next_cursor=cursor)

@router.get("/experts", response_model=Page[ExpertCardOut], status_code=200)
async def get_experts(query: Annotated[ExpertQuery, Query()], session: SessionDep):
    return await search_experts(session, query)

@router.get("/professions/{slug}/experts", response_model=Page[ExpertCardOut], status_code=200)
async def get_profession_experts(
    slug: str, query: Annotated[ExpertQuery, Query()], session: SessionDep
):
    if not await session.scalar(
        select(Profession.id).where(Profession.slug == slug, Profession.is_active)
    ):
        raise NotFound("Profession not found")
    return await search_experts(session, query.model_copy(update={"profession": slug}))

@router.get("/experts/{expert_id}", response_model=ExpertOut, status_code=200)
async def get_expert(expert_id: uuid.UUID, session: SessionDep):
    e = await get_visible_expert(session, expert_id)
    professions = await professions_by_expert(session, [e.user_id])
    return ExpertOut(id=e.user_id, display_name=e.display_name, photo_url=e.photo_url,
        headline=e.headline, description=e.description, education=e.education,
        professions=professions[e.user_id], years_experience=e.years_experience,
        languages=e.languages, rating_avg=e.rating_avg, rating_count=e.rating_count)

@router.get("/experts/{expert_id}/slots", response_model=Page[SlotOut], status_code=200)
async def get_slots(
    expert_id: uuid.UUID, query: Annotated[SlotQuery, Query()], user: CurrentUser,
    session: SessionDep,
):
    await get_visible_expert(session, expert_id)
    minutes = LESSON_MINUTES
    if query.kind == LessonKind.regular:
        subscription = await active_subscription(session, user.id, expert_id)
        if subscription:
            minutes = (await session.get_one(Plan, subscription.plan_id)).lesson_minutes
    schedules = await load_schedules(session, [expert_id], query.from_, query.to)
    slots = free_slots(schedules[expert_id], query.from_, query.to, minutes, datetime.now(UTC))
    return Page(items=[SlotOut(start_at=s, end_at=s + timedelta(minutes=minutes)) for s in slots])

@router.get("/experts/{expert_id}/reviews", response_model=Page[ReviewOut], status_code=200)
async def get_expert_reviews(
    expert_id: uuid.UUID, query: Annotated[PageQuery, Query()], user: CurrentUser,
    session: SessionDep,
):
    await get_visible_expert(session, expert_id)
    items, cursor = await list_reviews(session, expert_id, query)
    return Page(items=items, next_cursor=cursor)
