import uuid
from typing import Annotated

from fastapi import APIRouter, Query
from sqlalchemy import delete, func, or_, select

from ..deps import CurrentExpert, SessionDep
from ..errors import NotFound
from ..models import (AvailabilityException, AvailabilityRule, ExpertProfession, ExpertProfile,
    Lesson, LessonSettlement, Material, MaterialKind, MaterialShare, Profession, StudentProfile,
    Subscription, SubscriptionStatus)
from ..middleware.rules import CURRENCY
from ..schemas import (AvailabilityExceptionIn, AvailabilityExceptionOut, AvailabilityIn,
    AvailabilityOut, AvailabilityRuleItem, EarningsLessonOut, EarningsOut, ExpertProfileIn,
    ExpertProfileOut, ExpertStudentDetailOut, ExpertStudentOut, LessonOut, LessonQuery,
    MaterialIn, MaterialOut, MaterialSharesIn, Money, Page, PageQuery, ReviewOut)
from ..middleware.services import (invalid_field, lesson_outs, list_lessons, list_reviews, material_out,
    paginate, professions_by_expert, subscription_outs)

router = APIRouter(prefix="/expert/me", tags=["expert"])


async def profile_out(session: SessionDep, profile: ExpertProfile) -> ExpertProfileOut:
    professions = await professions_by_expert(session, [profile.user_id])
    return ExpertProfileOut(headline=profile.headline, description=profile.description,
        education=profile.education, languages=profile.languages,
        professions=professions[profile.user_id])

@router.get("/profile", response_model=ExpertProfileOut, status_code=200)
async def get_my_profile(user: CurrentExpert, session: SessionDep):
    return await profile_out(session, await session.get_one(ExpertProfile, user.id))

@router.put("/profile", response_model=ExpertProfileOut, status_code=200)
async def update_my_profile(data: ExpertProfileIn, user: CurrentExpert, session: SessionDep):
    slugs = set(data.professions)
    profession_ids = list(await session.scalars(
        select(Profession.id).where(Profession.slug.in_(slugs), Profession.is_active)))
    if len(profession_ids) != len(slugs):
        raise invalid_field("professions", "Unknown profession")

    profile = await session.get_one(ExpertProfile, user.id, with_for_update=True)
    for name in ("headline", "description", "education", "languages"):
        setattr(profile, name, getattr(data, name))
    await session.execute(delete(ExpertProfession).where(ExpertProfession.expert_id == user.id))
    session.add_all(ExpertProfession(expert_id=user.id, profession_id=i) for i in profession_ids)
    await session.commit()
    return await profile_out(session, profile)


@router.get("/availability", response_model=AvailabilityOut, status_code=200)
async def get_availability(user: CurrentExpert, session: SessionDep):
    rules = await session.scalars(select(AvailabilityRule)
        .where(AvailabilityRule.expert_id == user.id)
        .order_by(AvailabilityRule.weekday, AvailabilityRule.start_time))
    return AvailabilityOut(rules=[
        AvailabilityRuleItem(weekday=r.weekday, start_time=r.start_time, end_time=r.end_time)
        for r in rules
    ])

@router.put("/availability", response_model=AvailabilityOut, status_code=200)
async def replace_availability(data: AvailabilityIn, user: CurrentExpert, session: SessionDep):
    await session.get_one(ExpertProfile, user.id, with_for_update=True)
    await session.execute(delete(AvailabilityRule).where(AvailabilityRule.expert_id == user.id))
    session.add_all(AvailabilityRule(expert_id=user.id, weekday=r.weekday,
        start_time=r.start_time, end_time=r.end_time) for r in data.rules)
    await session.commit()
    return AvailabilityOut(rules=data.rules)

@router.post("/availability/exceptions", response_model=AvailabilityExceptionOut, status_code=201)
async def create_exception(
    data: AvailabilityExceptionIn, user: CurrentExpert, session: SessionDep
):
    exception = AvailabilityException(expert_id=user.id, start_at=data.start_at,
        end_at=data.end_at, kind=data.kind)
    session.add(exception)
    await session.commit()
    return AvailabilityExceptionOut(id=exception.id, start_at=exception.start_at,
        end_at=exception.end_at, kind=exception.kind)

@router.delete("/availability/exceptions/{exception_id}", status_code=204)
async def delete_exception(exception_id: uuid.UUID, user: CurrentExpert, session: SessionDep):
    exception = await session.get(AvailabilityException, exception_id)
    if exception is None or exception.expert_id != user.id:
        raise NotFound()
    await session.delete(exception)
    await session.commit()


@router.get("/lessons", response_model=Page[LessonOut], status_code=200)
async def get_my_lessons(
    query: Annotated[LessonQuery, Query()], user: CurrentExpert, session: SessionDep
):
    items, cursor = await list_lessons(
        session, select(Lesson).where(Lesson.expert_id == user.id), query)
    return Page(items=items, next_cursor=cursor)


def my_students(expert_id: uuid.UUID):
    return select(StudentProfile).where(or_(
        StudentProfile.user_id.in_(
            select(Lesson.student_id).where(Lesson.expert_id == expert_id)),
        StudentProfile.user_id.in_(
            select(Subscription.student_id).where(
                Subscription.expert_id == expert_id,
                Subscription.status.in_(
                    (SubscriptionStatus.active, SubscriptionStatus.expired)))),
    ))

@router.get("/students", response_model=Page[ExpertStudentOut], status_code=200)
async def get_my_students(
    query: Annotated[PageQuery, Query()], user: CurrentExpert, session: SessionDep
):
    students, cursor = await paginate(session, my_students(user.id)
        .order_by(StudentProfile.display_name, StudentProfile.user_id), query)
    items = [
        ExpertStudentOut(id=s.user_id, display_name=s.display_name,
            education_stage=s.education_stage, grade_or_year=s.grade_or_year)
        for s in students
    ]
    return Page(items=items, next_cursor=cursor)

@router.get("/students/{student_id}", response_model=ExpertStudentDetailOut, status_code=200)
async def get_my_student(student_id: uuid.UUID, user: CurrentExpert, session: SessionDep):
    student = await session.scalar(
        my_students(user.id).where(StudentProfile.user_id == student_id))
    if student is None:
        raise NotFound("Student not found")
    subscription = await session.scalar(select(Subscription).where(
        Subscription.student_id == student_id,
        Subscription.expert_id == user.id,
        Subscription.status.in_((SubscriptionStatus.active, SubscriptionStatus.expired)),
    ).order_by(Subscription.created_at.desc()).limit(1))
    lessons = list(await session.scalars(select(Lesson)
        .where(Lesson.student_id == student_id, Lesson.expert_id == user.id)
        .order_by(Lesson.start_at.desc())))
    return ExpertStudentDetailOut(
        id=student.user_id,
        display_name=student.display_name,
        education_stage=student.education_stage,
        grade_or_year=student.grade_or_year,
        subscription=(await subscription_outs(session, [subscription]))[0] if subscription else None,
        lessons=await lesson_outs(session, lessons),
    )


async def get_my_material(
    material_id: uuid.UUID, expert_id: uuid.UUID, session: SessionDep
) -> Material:
    material = await session.get(Material, material_id, with_for_update=True)
    if material is None or material.expert_id != expert_id:
        raise NotFound("Material not found")
    return material

@router.get("/materials", response_model=Page[MaterialOut], status_code=200)
async def get_my_materials(
    query: Annotated[PageQuery, Query()], user: CurrentExpert, session: SessionDep
):
    materials, cursor = await paginate(session, select(Material)
        .where(Material.expert_id == user.id)
        .order_by(Material.created_at.desc(), Material.id), query)
    return Page(items=[material_out(m) for m in materials], next_cursor=cursor)

@router.post("/materials", response_model=MaterialOut, status_code=201)
async def create_material(data: MaterialIn, user: CurrentExpert, session: SessionDep):
    if data.kind == MaterialKind.file:
        raise invalid_field("kind", "File uploads are not available yet")
    material = Material(expert_id=user.id, title=data.title, kind=data.kind, url=data.url)
    session.add(material)
    await session.commit()
    return material_out(material)

@router.delete("/materials/{material_id}", status_code=204)
async def delete_material(material_id: uuid.UUID, user: CurrentExpert, session: SessionDep):
    await session.delete(await get_my_material(material_id, user.id, session))
    await session.commit()

@router.put("/materials/{material_id}/shares", status_code=204)
async def replace_shares(
    material_id: uuid.UUID, data: MaterialSharesIn, user: CurrentExpert, session: SessionDep
):
    await get_my_material(material_id, user.id, session)
    wanted = set(data.student_ids)
    found = list(await session.scalars(
        my_students(user.id).where(StudentProfile.user_id.in_(wanted))))
    if len(found) != len(wanted):
        raise NotFound("Student not found")
    await session.execute(delete(MaterialShare).where(MaterialShare.material_id == material_id))
    session.add_all(MaterialShare(material_id=material_id, student_id=i) for i in wanted)
    await session.commit()


@router.get("/reviews", response_model=Page[ReviewOut], status_code=200)
async def get_my_reviews(
    query: Annotated[PageQuery, Query()], user: CurrentExpert, session: SessionDep
):
    items, cursor = await list_reviews(session, user.id, query)
    return Page(items=items, next_cursor=cursor)

@router.get("/earnings", response_model=EarningsOut, status_code=200)
async def get_earnings(user: CurrentExpert, session: SessionDep):
    total, count = (await session.execute(
        select(func.coalesce(func.sum(LessonSettlement.expert_share_minor), 0), func.count())
        .where(LessonSettlement.expert_id == user.id))).one()
    return EarningsOut(currency=CURRENCY, total_earned_minor=total, lessons_count=count)

@router.get("/earnings/lessons", response_model=Page[EarningsLessonOut], status_code=200)
async def get_lesson_earnings(
    query: Annotated[PageQuery, Query()], user: CurrentExpert, session: SessionDep
):
    settlements, cursor = await paginate(session, select(LessonSettlement)
        .where(LessonSettlement.expert_id == user.id)
        .order_by(LessonSettlement.created_at.desc(), LessonSettlement.lesson_id), query)
    items = [
        EarningsLessonOut(
            lesson_id=s.lesson_id,
            gross=Money(amount_minor=s.gross_minor, currency=CURRENCY),
            commission=Money(amount_minor=s.commission_minor, currency=CURRENCY),
            expert_share=Money(amount_minor=s.expert_share_minor, currency=CURRENCY),
        )
        for s in settlements
    ]
    return Page(items=items, next_cursor=cursor)
