import { useEffect, useState, type FormEvent } from 'react'
import { formatApiError } from '../../api/errorMessages'
import {
  createExpertMaterial,
  deleteExpertMaterial,
  getMyExpertMaterials,
  getMyExpertStudents,
  replaceMaterialShares,
} from '../../api/expertApp'
import type { ExpertStudentItem, MaterialItem } from '../../api/types'
import { useAuth } from '../../context/useAuth'
import { formatDateTimeInTz } from '../../utils/format'

export function ExpertMaterialsPage() {
  const { user } = useAuth()
  const timezone = user?.timezone || 'Asia/Almaty'

  const [materials, setMaterials] = useState<MaterialItem[]>([])
  const [students, setStudents] = useState<ExpertStudentItem[]>([])
  const [reloadNonce, setReloadNonce] = useState(0)
  const [loadedNonce, setLoadedNonce] = useState(-1)

  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [isCreating, setIsCreating] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const [sharingId, setSharingId] = useState<string | null>(null)
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([])
  const [isSharing, setIsSharing] = useState(false)

  const isLoading = loadedNonce !== reloadNonce

  useEffect(() => {
    let cancelled = false
    void Promise.all([getMyExpertMaterials(), getMyExpertStudents()])
      .then(([matRes, stRes]) => {
        if (cancelled) return
        setMaterials(matRes.items)
        setStudents(stRes.items)
        setLoadedNonce(reloadNonce)
      })
      .catch((err) => {
        if (cancelled) return
        setErrorMsg(formatApiError(err))
        setLoadedNonce(reloadNonce)
      })
    return () => {
      cancelled = true
    }
  }, [reloadNonce])

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    setSuccessMsg(null)
    if (!title.trim() || !url.trim()) return

    setIsCreating(true)
    try {
      await createExpertMaterial({
        title: title.trim(),
        kind: 'link',
        url: url.trim(),
      })
      setTitle('')
      setUrl('')
      setSuccessMsg('Материал добавлен.')
      setReloadNonce((n) => n + 1)
    } catch (err) {
      setErrorMsg(formatApiError(err))
    } finally {
      setIsCreating(false)
    }
  }

  const handleDelete = async (materialId: string) => {
    setErrorMsg(null)
    try {
      await deleteExpertMaterial(materialId)
      setReloadNonce((n) => n + 1)
    } catch (err) {
      setErrorMsg(formatApiError(err))
    }
  }

  const toggleStudent = (id: string) => {
    setSelectedStudentIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  const handleSaveShares = async (materialId: string) => {
    setIsSharing(true)
    setErrorMsg(null)
    try {
      await replaceMaterialShares(materialId, selectedStudentIds)
      setSharingId(null)
      setSuccessMsg('Доступ к материалу обновлён.')
    } catch (err) {
      setErrorMsg(formatApiError(err))
    } finally {
      setIsSharing(false)
    }
  }

  return (
    <div className="expert-page">
      <header className="expert-page__header">
        <div>
          <h1>Материалы</h1>
          <p>
            Добавляйте полезные ссылки и открывайте доступ выбранным ученикам.
          </p>
        </div>
      </header>

      {errorMsg && (
        <div className="expert-alert expert-alert--error" role="alert">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="expert-alert expert-alert--success">{successMsg}</div>
      )}

      <section className="expert-card">
        <h2 className="expert-card__title">Добавить материал-ссылку</h2>
        <form className="expert-list" onSubmit={handleCreate}>
          <div className="expert-row-2">
            <label className="expert-field">
              <span>Название</span>
              <input
                type="text"
                required
                maxLength={200}
                placeholder="Гайд по выбору IT-профессий"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
            <label className="expert-field">
              <span>Ссылка (https://)</span>
              <input
                type="url"
                required
                placeholder="https://example.com/guide"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
              />
            </label>
          </div>
          <div>
            <button
              type="submit"
              className="expert-btn expert-btn--primary"
              disabled={isCreating}
            >
              {isCreating ? 'Добавляем...' : 'Добавить материал'}
            </button>
          </div>
        </form>
      </section>

      <section className="expert-card">
        <h2 className="expert-card__title">Мои материалы</h2>
        {isLoading ? (
          <p className="expert-card__muted">Загружаем материалы...</p>
        ) : materials.length === 0 ? (
          <p className="expert-card__muted">Материалов пока нет.</p>
        ) : (
          <div className="expert-list">
            {materials.map((mat) => (
              <article key={mat.id} className="expert-row">
                <div className="expert-row__main">
                  <div className="expert-row__title">{mat.title}</div>
                  <div className="expert-row__meta">
                    {mat.url && (
                      <a
                        href={mat.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ color: '#fd4b4b', marginRight: 10 }}
                      >
                        {mat.url}
                      </a>
                    )}
                    <span>{formatDateTimeInTz(mat.created_at, timezone)}</span>
                  </div>
                </div>

                <div className="expert-row__actions">
                  <button
                    type="button"
                    className="expert-btn expert-btn--secondary"
                    onClick={() => {
                      setSharingId(sharingId === mat.id ? null : mat.id)
                      setSelectedStudentIds([])
                    }}
                  >
                    Поделиться
                  </button>
                  <button
                    type="button"
                    className="expert-btn expert-btn--danger"
                    onClick={() => void handleDelete(mat.id)}
                  >
                    Удалить
                  </button>
                </div>

                {sharingId === mat.id && (
                  <div
                    style={{
                      width: '100%',
                      paddingTop: 10,
                      borderTop: '1px solid var(--app-border)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10,
                    }}
                  >
                    {students.length === 0 ? (
                      <span className="expert-card__muted">
                        Нет учеников для предоставления доступа.
                      </span>
                    ) : (
                      <>
                        <div className="expert-chips">
                          {students.map((st) => (
                            <button
                              key={st.id}
                              type="button"
                              className={`expert-chip ${selectedStudentIds.includes(st.id) ? 'is-selected' : ''}`}
                              onClick={() => toggleStudent(st.id)}
                            >
                              {st.display_name}
                            </button>
                          ))}
                        </div>
                        <div>
                          <button
                            type="button"
                            className="expert-btn expert-btn--primary"
                            disabled={isSharing}
                            onClick={() => void handleSaveShares(mat.id)}
                          >
                            {isSharing ? 'Сохраняем...' : 'Сохранить доступ'}
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
