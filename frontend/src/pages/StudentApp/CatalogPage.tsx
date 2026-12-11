import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { getProfessions } from '../../api/auth'
import { getExperts } from '../../api/catalog'
import type {
  ExpertCard,
  ExpertSort,
  Locale,
  ProfessionItem,
} from '../../api/types'
import { useAuth } from '../../context/useAuth'
import { formatDateTimeInTz } from '../../utils/format'
import { CATALOG_COPY, LANGUAGE_LABELS, SORT_OPTIONS } from './studentData'
import './CatalogPage.scss'

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/)
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('')
}

export function CatalogPage() {
  const { user } = useAuth()
  const tz = user?.timezone || 'Asia/Almaty'

  const [professions, setProfessions] = useState<ProfessionItem[]>([])
  const [experts, setExperts] = useState<ExpertCard[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [loadedKey, setLoadedKey] = useState<string | null>(null)
  const [retryNonce, setRetryNonce] = useState(0)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [selectedProfession, setSelectedProfession] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [language, setLanguage] = useState<Locale | ''>('')
  const [minYears, setMinYears] = useState('')
  const [minRating, setMinRating] = useState('')
  const [sort, setSort] = useState<ExpertSort>('rating')

  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    const trimmed = searchQuery.trim()
    const timer = window.setTimeout(
      () => setDebouncedQuery(trimmed),
      trimmed ? 250 : 0,
    )
    return () => window.clearTimeout(timer)
  }, [searchQuery])

  useEffect(() => {
    void getProfessions()
      .then((items) => setProfessions(items))
      .catch(() => {})
  }, [])

  const requestKey = `${selectedProfession}|${language}|${minYears}|${minRating}|${debouncedQuery}|${sort}|${retryNonce}`
  const isLoading = loadedKey !== requestKey

  useEffect(() => {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    const { signal } = controller

    void getExperts(
      {
        profession: selectedProfession || undefined,
        language: language || undefined,
        min_years: minYears ? Number(minYears) : undefined,
        min_rating: minRating ? Number(minRating) : undefined,
        q: debouncedQuery || undefined,
        sort,
        limit: 12,
      },
      signal,
    )
      .then((res) => {
        if (signal.aborted) return
        setExperts(res.items)
        setNextCursor(res.next_cursor)
        setError(null)
        setLoadedKey(requestKey)
      })
      .catch((err) => {
        if (
          signal.aborted ||
          (err instanceof Error && err.name === 'AbortError')
        ) {
          return
        }
        setError(CATALOG_COPY.errorText)
        setLoadedKey(requestKey)
      })

    return () => {
      controller.abort()
    }
  }, [
    selectedProfession,
    language,
    minYears,
    minRating,
    debouncedQuery,
    sort,
    requestKey,
  ])

  useEffect(() => {
    const id = window.setInterval(() => {
      if (!document.hidden) {
        setRetryNonce((n) => n + 1)
      }
    }, 15_000)
    return () => window.clearInterval(id)
  }, [])

  const handleLoadMore = async () => {
    if (!nextCursor || isLoadingMore) return
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    const { signal } = controller

    setIsLoadingMore(true)
    try {
      const res = await getExperts(
        {
          profession: selectedProfession || undefined,
          language: language || undefined,
          min_years: minYears ? Number(minYears) : undefined,
          min_rating: minRating ? Number(minRating) : undefined,
          q: debouncedQuery || undefined,
          sort,
          cursor: nextCursor,
          limit: 12,
        },
        signal,
      )
      if (signal.aborted) return
      setExperts((prev) => [...prev, ...res.items])
      setNextCursor(res.next_cursor)
    } catch (err) {
      if (
        signal.aborted ||
        (err instanceof Error && err.name === 'AbortError')
      ) {
        return
      }
      setError(CATALOG_COPY.errorText)
    } finally {
      if (!signal.aborted) {
        setIsLoadingMore(false)
      }
    }
  }

  const hasActiveFilters = Boolean(
    selectedProfession || searchQuery.trim() || language || minYears || minRating,
  )

  const resetFilters = () => {
    setSelectedProfession('')
    setSearchQuery('')
    setLanguage('')
    setMinYears('')
    setMinRating('')
    setSort('rating')
  }

  return (
    <div className="catalog-page">
      <header className="catalog-page__header">
        <div>
          <h1 className="catalog-page__title">{CATALOG_COPY.title}</h1>
          <p className="catalog-page__subtitle">{CATALOG_COPY.subtitle}</p>
        </div>
      </header>

      {/* Поиск и сортировка */}
      <div className="catalog-page__controls">
        <input
          type="search"
          className="catalog-page__search"
          placeholder={CATALOG_COPY.searchPlaceholder}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          aria-label="Поиск экспертов"
        />

        <select
          className="catalog-page__select"
          value={sort}
          onChange={(e) => setSort(e.target.value as ExpertSort)}
          aria-label="Сортировка"
        >
          {SORT_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {/* Пилюли профессий */}
      <div className="catalog-page__professions" role="group" aria-label="Профессии">
        <button
          type="button"
          className={`catalog-page__pill ${selectedProfession === '' ? 'is-active' : ''}`}
          onClick={() => setSelectedProfession('')}
        >
          {CATALOG_COPY.allProfessions}
        </button>
        {professions.map((prof) => (
          <button
            key={prof.id}
            type="button"
            className={`catalog-page__pill ${selectedProfession === prof.slug ? 'is-active' : ''}`}
            onClick={() => setSelectedProfession(prof.slug)}
          >
            {prof.title}
          </button>
        ))}
      </div>

      {/* Дополнительные фильтры */}
      <div className="catalog-page__filters">
        <select
          className="catalog-page__filter-select"
          value={language}
          onChange={(e) => setLanguage(e.target.value as Locale | '')}
          aria-label="Язык консультации"
        >
          <option value="">Любой язык</option>
          <option value="ru">Русский</option>
          <option value="kk">Қазақша</option>
          <option value="en">English</option>
        </select>

        <select
          className="catalog-page__filter-select"
          value={minYears}
          onChange={(e) => setMinYears(e.target.value)}
          aria-label="Минимальный опыт"
        >
          <option value="">Любой опыт</option>
          <option value="3">От 3 лет</option>
          <option value="5">От 5 лет</option>
          <option value="8">От 8 лет</option>
        </select>

        <select
          className="catalog-page__filter-select"
          value={minRating}
          onChange={(e) => setMinRating(e.target.value)}
          aria-label="Минимальный рейтинг"
        >
          <option value="">Любой рейтинг</option>
          <option value="4.5">От 4.5 ★</option>
          <option value="4.8">От 4.8 ★</option>
        </select>

        {hasActiveFilters && (
          <button
            type="button"
            className="catalog-page__reset-btn"
            onClick={resetFilters}
          >
            {CATALOG_COPY.resetFilters}
          </button>
        )}
      </div>

      {/* Состояния загрузки / ошибки / пусто / сетка */}
      {isLoading ? (
        <div className="catalog-page__state">{CATALOG_COPY.loading}</div>
      ) : error ? (
        <div className="catalog-page__state">
          <p>{error}</p>
          <button
            type="button"
            className="catalog-page__retry-btn"
            onClick={() => setRetryNonce((n) => n + 1)}
          >
            {CATALOG_COPY.retry}
          </button>
        </div>
      ) : experts.length === 0 ? (
        <div className="catalog-page__state">
          <h3>{CATALOG_COPY.emptyTitle}</h3>
          <p>{CATALOG_COPY.emptyText}</p>
          {hasActiveFilters && (
            <button
              type="button"
              className="catalog-page__retry-btn"
              onClick={resetFilters}
            >
              {CATALOG_COPY.resetFilters}
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="catalog-page__grid">
            {experts.map((expert) => (
              <article key={expert.id} className="expert-card">
                <div className="expert-card__top">
                  {expert.photo_url ? (
                    <img
                      src={expert.photo_url}
                      alt={expert.display_name}
                      className="expert-card__avatar-img"
                    />
                  ) : (
                    <div className="expert-card__avatar" aria-hidden="true">
                      {getInitials(expert.display_name)}
                    </div>
                  )}

                  <div className="expert-card__identity">
                    <div className="expert-card__name-row">
                      <h2 className="expert-card__name">
                        {expert.display_name}
                      </h2>
                      <span className="expert-card__rating">
                        ★ {expert.rating_avg.toFixed(1)} ({expert.rating_count})
                      </span>
                    </div>
                    <p className="expert-card__headline">{expert.headline}</p>
                  </div>
                </div>

                <div className="expert-card__tags">
                  {expert.professions.map((prof) => (
                    <span key={prof.slug} className="expert-card__tag">
                      {prof.title}
                    </span>
                  ))}
                </div>

                <div className="expert-card__meta">
                  <span>Опыт: {expert.years_experience} лет</span>
                  <span>
                    Языки:{' '}
                    {expert.languages.map((l) => LANGUAGE_LABELS[l]).join(', ')}
                  </span>
                </div>

                <div className="expert-card__footer">
                  <div className="expert-card__next-slot">
                    {expert.next_available_at ? (
                      <>
                        <span>{CATALOG_COPY.nextSlotPrefix}</span>{' '}
                        <strong>
                          {formatDateTimeInTz(expert.next_available_at, tz)}
                        </strong>
                      </>
                    ) : (
                      <span>{CATALOG_COPY.noSlots}</span>
                    )}
                  </div>

                  <Link
                    to={`/student/experts/${expert.id}`}
                    className="expert-card__cta"
                  >
                    {CATALOG_COPY.bookCta}
                  </Link>
                </div>
              </article>
            ))}
          </div>

          {nextCursor && (
            <div className="catalog-page__more-wrap">
              <button
                type="button"
                className="catalog-page__more-btn"
                disabled={isLoadingMore}
                onClick={() => void handleLoadMore()}
              >
                {isLoadingMore ? CATALOG_COPY.loading : CATALOG_COPY.loadMore}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
