import { useEffect, useState } from 'react'
import {
  deleteAdminUser,
  getAdminUsers,
  updateAdminUser,
  type AdminUserItem,
} from '../../api/admin'
import { formatApiError } from '../../api/errorMessages'
import type { UserRole, UserStatus } from '../../api/types'

export function AdminUsersTab() {
  const [users, setUsers] = useState<AdminUserItem[]>([])
  const [q, setQ] = useState('')
  const [roleFilter, setRoleFilter] = useState<UserRole | ''>('')
  const [statusFilter, setStatusFilter] = useState<UserStatus | ''>('')

  const [reloadNonce, setReloadNonce] = useState(0)
  const [loadedKey, setLoadedKey] = useState('')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const [editingId, setEditingId] = useState<string | null>(null)
  const [editDisplayName, setEditDisplayName] = useState('')
  const [editFullName, setEditFullName] = useState('')
  const [editStatus, setEditStatus] = useState<UserStatus>('active')
  const [editExpertStatus, setEditExpertStatus] = useState<
    'pending' | 'approved' | 'suspended'
  >('approved')
  const [editGrade, setEditGrade] = useState('')
  const [editHeadline, setEditHeadline] = useState('')
  const [editPassword, setEditPassword] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  const requestKey = `${q}|${roleFilter}|${statusFilter}|${reloadNonce}`
  const isLoading = loadedKey !== requestKey

  useEffect(() => {
    let cancelled = false
    void getAdminUsers({ q, role: roleFilter, status: statusFilter })
      .then((res) => {
        if (cancelled) return
        setUsers(res)
        setErrorMsg(null)
        setLoadedKey(requestKey)
      })
      .catch((err) => {
        if (cancelled) return
        setErrorMsg(formatApiError(err))
        setLoadedKey(requestKey)
      })
    return () => {
      cancelled = true
    }
  }, [q, roleFilter, statusFilter, requestKey])

  const startEdit = (u: AdminUserItem) => {
    setEditingId(u.id)
    setEditDisplayName(u.display_name)
    setEditFullName(u.full_name)
    setEditStatus(u.status)
    setEditExpertStatus(u.expert_status || 'approved')
    setEditGrade(u.grade_or_year || '')
    setEditHeadline(u.headline || '')
    setEditPassword('')
    setErrorMsg(null)
    setSuccessMsg(null)
  }

  const handleSave = async (u: AdminUserItem) => {
    setIsSaving(true)
    setErrorMsg(null)
    setSuccessMsg(null)
    try {
      await updateAdminUser(u.id, {
        display_name: editDisplayName.trim() || undefined,
        full_name: editFullName.trim() || undefined,
        status: editStatus,
        expert_status: u.role === 'expert' ? editExpertStatus : undefined,
        grade_or_year:
          u.role === 'student' && editGrade.trim() ? editGrade.trim() : undefined,
        headline:
          u.role === 'expert' && editHeadline.trim()
            ? editHeadline.trim()
            : undefined,
        new_password: editPassword.trim() || undefined,
      })
      setEditingId(null)
      setSuccessMsg(`Пользователь ${editDisplayName} обновлён.`)
      setReloadNonce((n) => n + 1)
    } catch (err) {
      setErrorMsg(formatApiError(err))
    } finally {
      setIsSaving(false)
    }
  }

  const handleDelete = async (u: AdminUserItem) => {
    setErrorMsg(null)
    setSuccessMsg(null)
    try {
      await deleteAdminUser(u.id)
      setSuccessMsg(`Пользователь ${u.display_name} переведён в deleted.`)
      setReloadNonce((n) => n + 1)
    } catch (err) {
      setErrorMsg(formatApiError(err))
    }
  }

  return (
    <div className="admin-section">
      <div className="admin-filters">
        <input
          type="search"
          placeholder="Поиск по имени, email или телефону..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as UserRole | '')}
        >
          <option value="">Все роли</option>
          <option value="student">Студенты</option>
          <option value="expert">Эксперты</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as UserStatus | '')}
        >
          <option value="">Все статусы</option>
          <option value="active">active</option>
          <option value="pending_verification">pending_verification</option>
          <option value="suspended">suspended</option>
          <option value="deleted">deleted</option>
        </select>
      </div>

      {errorMsg && (
        <div className="admin-alert admin-alert--error" role="alert">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="admin-alert admin-alert--success">{successMsg}</div>
      )}

      {isLoading ? (
        <div className="admin-card">Загружаем пользователей...</div>
      ) : users.length === 0 ? (
        <div className="admin-card">Пользователи не найдены.</div>
      ) : (
        <div className="admin-list">
          {users.map((u) => (
            <article key={u.id} className="admin-row">
              <div className="admin-row__top">
                <div>
                  <div className="admin-row__title">
                    {u.display_name}{' '}
                    <span className="admin-pill">
                      {u.role === 'expert' ? 'Эксперт' : 'Студент'}
                    </span>
                    <span className="admin-pill">{u.status}</span>
                    {u.expert_status && (
                      <span className="admin-pill">{u.expert_status}</span>
                    )}
                  </div>
                  <div className="admin-row__meta">
                    {u.full_name} · {u.email || u.phone || '—'} · {u.timezone}
                  </div>
                </div>

                <div className="admin-row__actions">
                  <button
                    type="button"
                    className="admin-btn admin-btn--secondary"
                    onClick={() =>
                      editingId === u.id ? setEditingId(null) : startEdit(u)
                    }
                  >
                    {editingId === u.id ? 'Закрыть' : 'Изменить'}
                  </button>
                  {u.status !== 'deleted' && (
                    <button
                      type="button"
                      className="admin-btn admin-btn--danger"
                      onClick={() => void handleDelete(u)}
                    >
                      Удалить
                    </button>
                  )}
                </div>
              </div>

              {editingId === u.id && (
                <div className="admin-edit-box">
                  <div className="admin-row-2">
                    <label className="admin-field">
                      <span>Публичное имя</span>
                      <input
                        type="text"
                        value={editDisplayName}
                        onChange={(e) => setEditDisplayName(e.target.value)}
                      />
                    </label>
                    <label className="admin-field">
                      <span>ФИО</span>
                      <input
                        type="text"
                        value={editFullName}
                        onChange={(e) => setEditFullName(e.target.value)}
                      />
                    </label>
                  </div>

                  <div className="admin-row-2">
                    <label className="admin-field">
                      <span>Статус аккаунта</span>
                      <select
                        value={editStatus}
                        onChange={(e) =>
                          setEditStatus(e.target.value as UserStatus)
                        }
                      >
                        <option value="active">active</option>
                        <option value="pending_verification">
                          pending_verification
                        </option>
                        <option value="suspended">suspended</option>
                        <option value="deleted">deleted</option>
                      </select>
                    </label>

                    {u.role === 'expert' ? (
                      <label className="admin-field">
                        <span>Статус эксперта</span>
                        <select
                          value={editExpertStatus}
                          onChange={(e) =>
                            setEditExpertStatus(
                              e.target.value as
                                | 'pending'
                                | 'approved'
                                | 'suspended',
                            )
                          }
                        >
                          <option value="approved">approved</option>
                          <option value="pending">pending</option>
                          <option value="suspended">suspended</option>
                        </select>
                      </label>
                    ) : (
                      <label className="admin-field">
                        <span>Класс / курс</span>
                        <input
                          type="text"
                          value={editGrade}
                          onChange={(e) => setEditGrade(e.target.value)}
                        />
                      </label>
                    )}
                  </div>

                  <div className="admin-row-2">
                    {u.role === 'expert' && (
                      <label className="admin-field">
                        <span>Специализация (headline)</span>
                        <input
                          type="text"
                          value={editHeadline}
                          onChange={(e) => setEditHeadline(e.target.value)}
                        />
                      </label>
                    )}
                    <label className="admin-field">
                      <span>Новый пароль (опционально, мин. 8 симв.)</span>
                      <input
                        type="password"
                        value={editPassword}
                        placeholder="Оставьте пустым, чтобы не менять"
                        onChange={(e) => setEditPassword(e.target.value)}
                      />
                    </label>
                  </div>

                  <div>
                    <button
                      type="button"
                      className="admin-btn admin-btn--primary"
                      disabled={isSaving}
                      onClick={() => void handleSave(u)}
                    >
                      {isSaving ? 'Сохраняем...' : 'Сохранить изменения'}
                    </button>
                  </div>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
