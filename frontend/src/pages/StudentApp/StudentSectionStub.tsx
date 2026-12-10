import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { getStudentLessons } from '../../api/catalog'
import type { LessonItem } from '../../api/types'
import { useAuth } from '../../context/AuthContext'
import { formatDateTimeInTz } from '../../utils/format'
import { STUB_SECTIONS } from './studentData'

export function StudentSectionStub({
  section,
}: {
  section: keyof typeof STUB_SECTIONS
}) {
  const info = STUB_SECTIONS[section]
  return (
    <section
      style={{
        backgroundColor: '#ffffff',
        border: '1px solid #e6e8ec',
        borderRadius: 16,
        padding: 28,
        maxWidth: 680,
      }}
    >
      <h1 style={{ fontSize: 24, marginBottom: 10 }}>{info.title}</h1>
      <p style={{ color: '#555555', lineHeight: 1.5 }}>{info.description}</p>
    </section>
  )
}

export function StudentLessonsPreview() {
  const { user } = useAuth()
  const [lessons, setLessons] = useState<LessonItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    void getStudentLessons()
      .then((res) => setLessons(res.items))
      .finally(() => setLoading(false))
  }, [])

  const tz = user?.timezone || 'Asia/Almaty'

  return (
    <section>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          marginBottom: 20,
          flexWrap: 'wrap',
        }}
      >
        <h1 style={{ fontSize: 26 }}>Мои уроки</h1>
        <Link
          to="/student/catalog"
          className="welcome-btn-primary"
          style={{
            padding: '10px 18px',
            fontSize: 14,
            textDecoration: 'none',
          }}
        >
          Найти эксперта
        </Link>
      </div>

      {loading ? (
        <p style={{ color: '#555555' }}>Загружаем расписание...</p>
      ) : lessons.length === 0 ? (
        <div
          style={{
            backgroundColor: '#ffffff',
            border: '1px solid #e6e8ec',
            borderRadius: 16,
            padding: 28,
          }}
        >
          <p style={{ color: '#555555', marginBottom: 12 }}>
            У вас пока нет запланированных уроков.
          </p>
          <Link to="/student/catalog" style={{ color: '#fd4b4b', fontWeight: 600 }}>
            Перейти в каталог экспертов →
          </Link>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {lessons.map((lesson) => (
            <article
              key={lesson.id}
              style={{
                backgroundColor: '#ffffff',
                border: '1px solid #e6e8ec',
                borderRadius: 14,
                padding: 18,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 16,
                flexWrap: 'wrap',
              }}
            >
              <div>
                <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 4 }}>
                  {lesson.expert.display_name} ·{' '}
                  {lesson.kind === 'intro' ? 'Бесплатный вводный' : 'Урок'}
                </div>
                <div style={{ fontSize: 14, color: '#4b5260' }}>
                  {formatDateTimeInTz(lesson.start_at, tz)} ({tz})
                </div>
              </div>
              <span
                style={{
                  padding: '5px 10px',
                  borderRadius: 8,
                  backgroundColor: '#f0fdf4',
                  color: '#166534',
                  fontSize: 12,
                  fontWeight: 600,
                }}
              >
                {lesson.status === 'scheduled' ? 'Запланирован' : lesson.status}
              </span>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
