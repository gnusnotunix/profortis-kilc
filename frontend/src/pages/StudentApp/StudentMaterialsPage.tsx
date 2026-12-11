import { useEffect, useState } from 'react'
import { formatApiError } from '../../api/errorMessages'
import { getStudentMaterials } from '../../api/lessons'
import type { MaterialItem } from '../../api/types'
import { useAuth } from '../../context/useAuth'
import { formatDateTimeInTz } from '../../utils/format'

export function StudentMaterialsPage() {
  const { user } = useAuth()
  const timezone = user?.timezone || 'Asia/Almaty'

  const [materials, setMaterials] = useState<MaterialItem[]>([])
  const [isLoaded, setIsLoaded] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    void getStudentMaterials()
      .then((res) => {
        if (cancelled) return
        setMaterials(res.items)
        setIsLoaded(true)
      })
      .catch((err) => {
        if (cancelled) return
        setErrorMsg(formatApiError(err))
        setIsLoaded(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <section style={{ maxWidth: 880, display: 'grid', gap: 16 }}>
      <div>
        <h1 style={{ fontSize: 28, margin: 0 }}>Учебные материалы</h1>
        <p style={{ margin: '4px 0 0', color: 'var(--app-text-muted)', fontSize: 14 }}>
          Ссылки и полезные материалы, которыми с вами поделились эксперты.
        </p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          style={{
            padding: '10px 14px',
            borderRadius: 10,
            backgroundColor: 'var(--app-danger-bg)',
            border: '1px solid var(--app-danger-border)',
            color: 'var(--app-danger-text)',
            fontSize: 13,
          }}
        >
          {errorMsg}
        </div>
      )}

      {!isLoaded ? (
        <p style={{ color: 'var(--app-text-muted)' }}>Загружаем материалы...</p>
      ) : materials.length === 0 ? (
        <div
          style={{
            backgroundColor: 'var(--app-surface)',
            border: '1px solid var(--app-border)',
            borderRadius: 16,
            padding: 28,
            color: 'var(--app-text-muted)',
          }}
        >
          Эксперты пока не делились с вами материалами.
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {materials.map((mat) => (
            <article
              key={mat.id}
              style={{
                backgroundColor: 'var(--app-surface)',
                border: '1px solid var(--app-border)',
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
                <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>
                  {mat.title}
                </div>
                <div style={{ fontSize: 13, color: 'var(--app-text-muted)' }}>
                  Добавлено: {formatDateTimeInTz(mat.created_at, timezone)}
                </div>
              </div>
              {mat.url && (
                <a
                  href={mat.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    padding: '9px 16px',
                    borderRadius: 10,
                    backgroundColor: 'var(--app-accent-soft)',
                    color: 'var(--color-accent-primary)',
                    fontWeight: 600,
                    fontSize: 13,
                    textDecoration: 'none',
                  }}
                >
                  Открыть материал →
                </a>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
