import {
  ApiError,
  type CreateLessonRequest,
  type CursorListResponse,
  type ExpertCard,
  type ExpertDetail,
  type ExpertReview,
  type ExpertSlot,
  type ExpertsQueryParams,
  type LessonItem,
} from './types'

// ============================================================================
// ЛОКАЛЬНЫЙ МОК-АДАПТЕР КАТАЛОГА И БРОНИРОВАНИЯ (строго по API-SCHEMAS.md)
// ============================================================================

const MOCK_EXPERTS: ExpertDetail[] = [
  {
    id: 'exp-1',
    display_name: 'Данияр С.',
    photo_url: null,
    headline: 'Backend-разработчик, 9 лет в финтехе',
    description:
      'Помогаю школьникам и студентам разобраться в разработке ПО, архитектуре сервисов и выбрать первый язык программирования без лишней теории.',
    education: 'КБТУ, информационные системы; ментор технических стажировок',
    professions: [{ slug: 'software-engineer', title: 'Разработчик ПО' }],
    years_experience: 9,
    languages: ['ru', 'kk'],
    rating_avg: 4.9,
    rating_count: 27,
    next_available_at: null,
  },
  {
    id: 'exp-2',
    display_name: 'Алия М.',
    photo_url: null,
    headline: 'Lead UX/UI-дизайнер в продуктовой команде',
    description:
      'Разберём, чем отличается продуктовый дизайн от графического, посмотрим реальные макеты и составим план развития портфолио.',
    education: 'Британская высшая школа дизайна, продуктовый дизайн',
    professions: [{ slug: 'ux-ui-designer', title: 'UX/UI-дизайнер' }],
    years_experience: 7,
    languages: ['ru', 'en'],
    rating_avg: 4.8,
    rating_count: 19,
    next_available_at: null,
  },
  {
    id: 'exp-3',
    display_name: 'Тимур К.',
    photo_url: null,
    headline: 'Senior Data Analyst, 6 лет в e-commerce',
    description:
      'Расскажу, как устроена работа с данными, SQL и Python, и какие навыки действительно нужны для старта в аналитике.',
    education: 'Назарбаев Университет, прикладная математика',
    professions: [{ slug: 'data-analyst', title: 'Аналитик данных' }],
    years_experience: 6,
    languages: ['ru', 'kk', 'en'],
    rating_avg: 4.7,
    rating_count: 14,
    next_available_at: null,
  },
  {
    id: 'exp-4',
    display_name: 'Мадина А.',
    photo_url: null,
    headline: 'Директор по маркетингу, 10 лет опыта',
    description:
      'Помогу понять разницу между перформанс-маркетингом, бренд-менеджментом и контент-стратегией на реальных кейсах.',
    education: 'КИМЭП, маркетинг и коммуникации',
    professions: [{ slug: 'marketer', title: 'Маркетолог' }],
    years_experience: 10,
    languages: ['ru', 'kk'],
    rating_avg: 4.9,
    rating_count: 31,
    next_available_at: null,
  },
  {
    id: 'exp-5',
    display_name: 'Екатерина Б.',
    photo_url: null,
    headline: 'Практикующий психолог и профориентолог',
    description:
      'Провожу глубокий разбор сильных сторон, интересов и карьерных склонностей, чтобы выбрать профессию осознанно.',
    education: 'МГУ, факультет психологии; сертифицированный профориентолог',
    professions: [{ slug: 'psychologist', title: 'Психолог' }],
    years_experience: 12,
    languages: ['ru'],
    rating_avg: 5.0,
    rating_count: 42,
    next_available_at: null,
  },
  {
    id: 'exp-6',
    display_name: 'Арман Н.',
    photo_url: null,
    headline: 'Врач-терапевт, преподаватель медицинского вуза',
    description:
      'Честно расскажу о поступлении в медицинский, ординатуре, специализациях и ежедневной практике врача.',
    education: 'КазНМУ им. Асфендиярова, лечебное дело',
    professions: [{ slug: 'doctor', title: 'Врач' }],
    years_experience: 8,
    languages: ['ru', 'kk'],
    rating_avg: 4.8,
    rating_count: 16,
    next_available_at: null,
  },
]

const MOCK_REVIEWS: Record<string, ExpertReview[]> = {
  'exp-1': [
    {
      id: 'rev-1',
      rating: 5,
      text: 'Очень понятно объяснил разницу между фронтендом и бэкендом, дал конкретный план на 3 месяца.',
      created_at: '2026-11-18T10:00:00Z',
      student_label: 'Студент, 11 класс',
    },
    {
      id: 'rev-2',
      rating: 5,
      text: 'Отличный разбор реальных задач разработчика.',
      created_at: '2026-11-02T14:30:00Z',
      student_label: 'Студент, 2 курс',
    },
  ],
  'exp-2': [
    {
      id: 'rev-3',
      rating: 5,
      text: 'Посмотрели моё первое портфолио, сразу стало ясно, что доработать.',
      created_at: '2026-11-20T12:00:00Z',
      student_label: 'Студент, 1 курс',
    },
  ],
}

const bookedSlotKeys = new Set<string>()
const bookedIntroExpertIds = new Set<string>()
const idempotencyStore = new Map<string, LessonItem>()
const studentLessons: LessonItem[] = []

function buildSlotsForExpert(expertId: string): ExpertSlot[] {
  const slots: ExpertSlot[] = []
  const now = new Date()
  const baseDay = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1),
  )
  const utcHours = [5, 7, 10, 13]

  for (let d = 0; d < 5; d += 1) {
    for (const h of utcHours) {
      const start = new Date(baseDay.getTime() + d * 86400000 + h * 3600000)
      const end = new Date(start.getTime() + 45 * 60000)
      const startIso = start.toISOString()
      const key = `${expertId}:${startIso}`
      slots.push({
        start_at: startIso,
        end_at: end.toISOString(),
        is_available: !bookedSlotKeys.has(key),
      })
    }
  }
  return slots
}

function getNextAvailableSlot(expertId: string): string | null {
  const first = buildSlotsForExpert(expertId).find((s) => s.is_available)
  return first ? first.start_at : null
}

const delay = (ms = 180) => new Promise((resolve) => setTimeout(resolve, ms))

export async function mockGetExperts(
  params: ExpertsQueryParams = {},
): Promise<CursorListResponse<ExpertCard>> {
  await delay()
  let list = MOCK_EXPERTS.map((exp) => ({
    ...exp,
    next_available_at: getNextAvailableSlot(exp.id),
  }))

  if (params.profession) {
    list = list.filter((e) =>
      e.professions.some((p) => p.slug === params.profession),
    )
  }
  if (params.language) {
    list = list.filter((e) => e.languages.includes(params.language!))
  }
  if (params.min_years) {
    list = list.filter((e) => e.years_experience >= params.min_years!)
  }
  if (params.min_rating) {
    list = list.filter((e) => e.rating_avg >= params.min_rating!)
  }
  if (params.q?.trim()) {
    const q = params.q.trim().toLowerCase()
    list = list.filter(
      (e) =>
        e.display_name.toLowerCase().includes(q) ||
        e.headline.toLowerCase().includes(q) ||
        e.professions.some((p) => p.title.toLowerCase().includes(q)),
    )
  }

  if (params.sort === 'experience') {
    list.sort((a, b) => b.years_experience - a.years_experience)
  } else if (params.sort === 'soonest') {
    list.sort((a, b) =>
      (a.next_available_at || '').localeCompare(b.next_available_at || ''),
    )
  } else {
    list.sort((a, b) => b.rating_avg - a.rating_avg)
  }

  const limit = params.limit ?? 20
  const offset = params.cursor ? Number(params.cursor) || 0 : 0
  const slice = list.slice(offset, offset + limit)
  const nextCursor =
    offset + limit < list.length ? String(offset + limit) : null

  return { items: slice, next_cursor: nextCursor }
}

export async function mockGetExpertById(id: string): Promise<ExpertDetail> {
  await delay(140)
  const found = MOCK_EXPERTS.find((e) => e.id === id)
  if (!found) {
    throw new ApiError(404, 'not_found', 'Эксперт не найден')
  }
  return {
    ...found,
    next_available_at: getNextAvailableSlot(found.id),
  }
}

export async function mockGetExpertSlots(
  expertId: string,
): Promise<ExpertSlot[]> {
  await delay(140)
  return buildSlotsForExpert(expertId).filter((s) => s.is_available)
}

export async function mockGetExpertReviews(
  expertId: string,
): Promise<CursorListResponse<ExpertReview>> {
  await delay(120)
  const items = MOCK_REVIEWS[expertId] || [
    {
      id: `rev-default-${expertId}`,
      rating: 5,
      text: 'Очень полезная консультация, помогли определиться с направлением.',
      created_at: '2026-11-10T09:00:00Z',
      student_label: 'Студент, 10 класс',
    },
  ]
  return { items, next_cursor: null }
}

export async function mockCreateLesson(
  payload: CreateLessonRequest,
  idempotencyKey: string,
): Promise<LessonItem> {
  await delay(220)
  const existing = idempotencyStore.get(idempotencyKey)
  if (existing) return existing

  const expert = MOCK_EXPERTS.find((e) => e.id === payload.expert_id)
  if (!expert) {
    throw new ApiError(404, 'not_found', 'Эксперт не найден')
  }

  if (payload.kind === 'intro' && bookedIntroExpertIds.has(payload.expert_id)) {
    throw new ApiError(
      409,
      'already_booked_intro',
      'Бесплатный ознакомительный урок с этим экспертом уже использован.',
    )
  }

  const slotKey = `${payload.expert_id}:${payload.start_at}`
  if (bookedSlotKeys.has(slotKey)) {
    throw new ApiError(
      409,
      'slot_unavailable',
      'Этот слот уже занят. Список свободного времени обновлён.',
    )
  }

  bookedSlotKeys.add(slotKey)
  if (payload.kind === 'intro') {
    bookedIntroExpertIds.add(payload.expert_id)
  }

  const startDate = new Date(payload.start_at)
  const endDate = new Date(startDate.getTime() + 45 * 60000)
  const joinOpens = new Date(startDate.getTime() - 10 * 60000)
  const freeCancel = new Date(startDate.getTime() - 24 * 3600000)

  const lesson: LessonItem = {
    id: `lesson-${studentLessons.length + 1}`,
    kind: payload.kind,
    status: 'scheduled',
    start_at: startDate.toISOString(),
    end_at: endDate.toISOString(),
    expert: { id: expert.id, display_name: expert.display_name },
    student: { display_name: 'Айгерим' },
    video_mode: 'platform',
    can_join: false,
    join_opens_at: joinOpens.toISOString(),
    cancel_policy: {
      free_cancel_until: freeCancel.toISOString(),
      would_forfeit_lesson_now: false,
    },
  }

  idempotencyStore.set(idempotencyKey, lesson)
  studentLessons.unshift(lesson)
  return lesson
}

export async function mockGetStudentLessons(): Promise<
  CursorListResponse<LessonItem>
> {
  await delay(140)
  return { items: [...studentLessons], next_cursor: null }
}
