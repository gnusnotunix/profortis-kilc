import { useEffect, useState } from 'react'
import { formatApiError } from '../../api/errorMessages'
import {
  deleteServerRecording,
  getRecordingPlayback,
  getStudentRecordings,
} from '../../api/lessons'
import type { RecordingItem } from '../../api/types'
import { useAuth } from '../../context/useAuth'
import { formatDateTimeInTz } from '../../utils/format'
import {
  deleteLocalRecording,
  listLocalRecordings,
  type LocalRecordingEntry,
} from '../../utils/localRecordings'

const STATUS_LABELS: Record<string, string> = {
  ready: 'Готова',
  partial: 'Частичная',
  finalizing: 'Обрабатывается',
  recording: 'Идёт запись',
  failed: 'Ошибка',
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} КБ`
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`
}

export function StudentRecordingsPage() {
  const { user } = useAuth()
  const timezone = user?.timezone || 'Asia/Almaty'

  const [serverRecordings, setServerRecordings] = useState<RecordingItem[]>([])
  const [localRecordings, setLocalRecordings] = useState<LocalRecordingEntry[]>(
    [],
  )
  const [reloadNonce, setReloadNonce] = useState(0)
  const [loadedNonce, setLoadedNonce] = useState(-1)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const [activeVideoUrl, setActiveVideoUrl] = useState<string | null>(null)
  const [activeIsBlob, setActiveIsBlob] = useState(false)

  const isLoading = loadedNonce !== reloadNonce

  useEffect(() => {
    if (!user?.id) return
    let cancelled = false
    void Promise.all([
      getStudentRecordings().catch(() => ({ items: [], next_cursor: null })),
      listLocalRecordings(user.id).catch(() => []),
    ]).then(([srvRes, locRes]) => {
      if (cancelled) return
      setServerRecordings(srvRes.items)
      setLocalRecordings(locRes)
      setLoadedNonce(reloadNonce)
    })
    return () => {
      cancelled = true
    }
  }, [user?.id, reloadNonce])

  useEffect(() => {
    return () => {
      if (activeVideoUrl && activeIsBlob) {
        URL.revokeObjectURL(activeVideoUrl)
      }
    }
  }, [activeVideoUrl, activeIsBlob])

  const openVideo = (url: string, isBlob: boolean) => {
    if (activeVideoUrl && activeIsBlob) {
      URL.revokeObjectURL(activeVideoUrl)
    }
    setActiveVideoUrl(url)
    setActiveIsBlob(isBlob)
  }

  const handlePlayServer = async (id: string) => {
    setErrorMsg(null)
    try {
      const res = await getRecordingPlayback(id)
      openVideo(res.url, false)
    } catch (err) {
      setErrorMsg(formatApiError(err))
    }
  }

  const handleDeleteServer = async (id: string) => {
    setErrorMsg(null)
    try {
      await deleteServerRecording(id)
      setReloadNonce((n) => n + 1)
    } catch (err) {
      setErrorMsg(formatApiError(err))
    }
  }

  const handleDeleteLocal = async (id: string) => {
    await deleteLocalRecording(id)
    setReloadNonce((n) => n + 1)
  }

  return (
    <section style={{ maxWidth: 920, display: 'grid', gap: 18 }}>
      <div>
        <h1 style={{ fontSize: 28, margin: 0 }}>Записи уроков</h1>
        <p style={{ margin: '4px 0 0', color: 'var(--app-text-muted)', fontSize: 14 }}>
          Видеозаписи ваших консультаций, сохранённые на сервере и в браузере.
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

      {activeVideoUrl && (
        <div
          style={{
            backgroundColor: '#141518',
            borderRadius: 16,
            padding: 16,
            display: 'grid',
            gap: 10,
          }}
        >
          <video
            src={activeVideoUrl}
            controls
            autoPlay
            style={{ width: '100%', maxHeight: 440, borderRadius: 10 }}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="button"
              onClick={() => openVideo('', false)}
              style={{
                padding: '7px 14px',
                borderRadius: 8,
                border: '1px solid #30343d',
                backgroundColor: '#1d1f24',
                color: '#ffffff',
                cursor: 'pointer',
              }}
            >
              Закрыть плеер
            </button>
          </div>
        </div>
      )}

      {isLoading ? (
        <p style={{ color: 'var(--app-text-muted)' }}>Загружаем записи...</p>
      ) : serverRecordings.length === 0 && localRecordings.length === 0 ? (
        <div
          style={{
            backgroundColor: 'var(--app-surface)',
            border: '1px solid var(--app-border)',
            borderRadius: 16,
            padding: 28,
            color: 'var(--app-text-muted)',
          }}
        >
          У вас пока нет сохранённых записей уроков. Вы можете включить запись
          прямо во время видеоурока.
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {localRecordings.map((rec) => (
            <article
              key={rec.id}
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
                  Урок с {rec.expertName}
                </div>
                <div style={{ fontSize: 13, color: 'var(--app-text-muted)' }}>
                  {formatDateTimeInTz(rec.createdAt, timezone)} ·{' '}
                  {rec.durationSec} сек · {formatBytes(rec.sizeBytes)}
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => openVideo(URL.createObjectURL(rec.blob), true)}
                  style={{
                    padding: '8px 14px',
                    borderRadius: 8,
                    border: 'none',
                    backgroundColor: '#fd4b4b',
                    color: '#ffffff',
                    fontWeight: 600,
                    fontSize: 13,
                    cursor: 'pointer',
                  }}
                >
                  Смотреть
                </button>
                <a
                  href={URL.createObjectURL(rec.blob)}
                  download={`profortis-lesson-${rec.lessonId}.webm`}
                  style={{
                    padding: '8px 14px',
                    borderRadius: 8,
                    border: '1px solid var(--app-border-strong)',
                    backgroundColor: 'var(--app-surface-subtle)',
                    color: 'var(--app-text)',
                    fontWeight: 600,
                    fontSize: 13,
                    textDecoration: 'none',
                  }}
                >
                  Скачать .webm
                </a>
                <button
                  type="button"
                  onClick={() => void handleDeleteLocal(rec.id)}
                  style={{
                    padding: '8px 12px',
                    borderRadius: 8,
                    border: '1px solid var(--app-danger-border)',
                    backgroundColor: 'var(--app-danger-bg)',
                    color: 'var(--app-danger-text)',
                    fontWeight: 600,
                    fontSize: 12,
                    cursor: 'pointer',
                  }}
                >
                  Удалить
                </button>
              </div>
            </article>
          ))}

          {serverRecordings.map((rec) => (
            <article
              key={rec.id}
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
                  Запись урока ·{' '}
                  {STATUS_LABELS[rec.status] ?? rec.status}
                </div>
                <div style={{ fontSize: 13, color: 'var(--app-text-muted)' }}>
                  {formatDateTimeInTz(rec.created_at, timezone)}
                  {rec.duration_s ? ` · ${rec.duration_s} сек` : ''}
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                {(rec.status === 'ready' || rec.status === 'partial') && (
                  <button
                    type="button"
                    onClick={() => void handlePlayServer(rec.id)}
                    style={{
                      padding: '8px 14px',
                      borderRadius: 8,
                      border: 'none',
                      backgroundColor: '#fd4b4b',
                      color: '#ffffff',
                      fontWeight: 600,
                      fontSize: 13,
                      cursor: 'pointer',
                    }}
                  >
                    Смотреть
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleDeleteServer(rec.id)}
                  style={{
                    padding: '8px 12px',
                    borderRadius: 8,
                    border: '1px solid var(--app-danger-border)',
                    backgroundColor: 'var(--app-danger-bg)',
                    color: 'var(--app-danger-text)',
                    fontWeight: 600,
                    fontSize: 12,
                    cursor: 'pointer',
                  }}
                >
                  Удалить
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
