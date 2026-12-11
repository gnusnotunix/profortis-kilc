import asyncio

from sqlalchemy import select, update

from app.config import settings
from app.db import AsyncSessionLocal, engine
from app.models import ExpertProfile, ExpertStatus, Plan, Profession

PROFESSIONS = [
    {
        "slug": "software-engineer",
        "title": "Разработчик ПО",
        "translations": {"ru": "Разработчик ПО", "kk": "БҚ әзірлеуші", "en": "Software Engineer"},
    },
    {
        "slug": "ux-ui-designer",
        "title": "UX/UI-дизайнер",
        "translations": {"ru": "UX/UI-дизайнер", "kk": "UX/UI-дизайнер", "en": "UX/UI Designer"},
    },
    {
        "slug": "data-analyst",
        "title": "Аналитик данных",
        "translations": {"ru": "Аналитик данных", "kk": "Деректер талдаушысы", "en": "Data Analyst"},
    },
    {
        "slug": "product-manager",
        "title": "Продакт-менеджер",
        "translations": {"ru": "Продакт-менеджер", "kk": "Продакт-менеджер", "en": "Product Manager"},
    },
    {
        "slug": "marketer",
        "title": "Маркетолог",
        "translations": {"ru": "Маркетолог", "kk": "Маркетолог", "en": "Marketer"},
    },
    {
        "slug": "psychologist",
        "title": "Психолог",
        "translations": {"ru": "Психолог", "kk": "Психолог", "en": "Psychologist"},
    },
    {
        "slug": "doctor",
        "title": "Врач",
        "translations": {"ru": "Врач", "kk": "Дәрігер", "en": "Doctor"},
    },
    {
        "slug": "finance-analyst",
        "title": "Финансовый аналитик",
        "translations": {"ru": "Финансовый аналитик", "kk": "Қаржы талдаушысы", "en": "Financial Analyst"},
    },
    {
        "slug": "lawyer",
        "title": "Юрист",
        "translations": {"ru": "Юрист", "kk": "Заңгер", "en": "Lawyer"},
    },
    {
        "slug": "engineer",
        "title": "Инженер",
        "translations": {"ru": "Инженер", "kk": "Инженер", "en": "Engineer"},
    },
    {
        "slug": "architect",
        "title": "Архитектор",
        "translations": {"ru": "Архитектор", "kk": "Сәулетші", "en": "Architect"},
    },
    {
        "slug": "teacher",
        "title": "Педагог",
        "translations": {"ru": "Педагог", "kk": "Педагог", "en": "Teacher"},
    },
]

PLANS = [
    {
        "name": "Тариф 240.000 ₸/полгода",
        "period_days": 180,
        "lessons_included": 24,
        "lesson_minutes": 45,
        "price_minor": 24_000_000,
        "currency": "KZT",
        "is_active": True,
    },
    {
        "name": "Тариф 360.000 ₸/полгода",
        "period_days": 180,
        "lessons_included": 36,
        "lesson_minutes": 45,
        "price_minor": 36_000_000,
        "currency": "KZT",
        "is_active": True,
    },
]


async def seed() -> None:
    try:
        async with AsyncSessionLocal() as session:
            existing_slugs = set(await session.scalars(select(Profession.slug)))
            added_professions = 0
            for item in PROFESSIONS:
                if item["slug"] not in existing_slugs:
                    session.add(Profession(**item, is_active=True))
                    added_professions += 1

            existing_plans = set(await session.scalars(select(Plan.name)))
            added_plans = 0
            for item in PLANS:
                if item["name"] not in existing_plans:
                    session.add(Plan(**item))
                    added_plans += 1

            approved_experts = 0
            if settings.payments_mode == "mock":
                res = await session.execute(
                    update(ExpertProfile)
                    .where(ExpertProfile.status == ExpertStatus.pending)
                    .values(status=ExpertStatus.approved)
                )
                approved_experts = res.rowcount or 0

            await session.commit()

            total_professions = len(list(await session.scalars(select(Profession.id))))
            total_plans = len(list(await session.scalars(select(Plan.id))))
            print(
                f"Seeded professions: +{added_professions} (total {total_professions}), "
                f"plans: +{added_plans} (total {total_plans}), "
                f"approved pending experts: {approved_experts}"
            )
    finally:
        await engine.dispose()


if __name__ == "__main__":
    asyncio.run(seed())
