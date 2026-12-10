import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import {
  AUTHORS,
  AUTHORS_SECTION,
  FAQ_ITEMS,
  FAQ_SECTION,
  FOOTER_CONTENT,
  GIFT_CARDS,
  GIFTS_SECTION,
  HERO_CONTENT,
  HERO_STATS,
  PROCESS_STEPS,
  SAVINGS_SECTION,
  SAVINGS_STATS,
  STEPS_SECTION,
} from './welcomeData'
import './WelcomePage.scss'

export function WelcomePage() {
  const navigate = useNavigate()
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null)
  const [showFloatingCta, setShowFloatingCta] = useState(false)
  const heroCtaRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    const target = heroCtaRef.current
    if (!target) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        setShowFloatingCta(!entry.isIntersecting)
      },
      { threshold: 0 },
    )

    observer.observe(target)
    return () => observer.disconnect()
  }, [])

  const toggleFaq = (idx: number) => {
    setOpenFaqIndex((prev) => (prev === idx ? null : idx))
  }

  return (
    <div className="welcome-page">
      {/* =================================================================== */}
      {/* СЕКЦИЯ 1: HERO                                                      */}
      {/* =================================================================== */}
      <header className="welcome-hero">
        <div className="welcome-hero__card">
          <div className="welcome-hero__top">
            <span className="welcome-hero__logo" aria-label={HERO_CONTENT.logo}>
              {HERO_CONTENT.logo}
            </span>

            <div className="welcome-hero__nav">
              <Link to="/Usergate?mode=login" className="welcome-hero__nav-link">
                {HERO_CONTENT.loginLinkLabel}
              </Link>
              <Link to="/ExpertGate" className="welcome-hero__nav-link">
                {HERO_CONTENT.expertLinkLabel}
              </Link>
            </div>

            <div className="welcome-hero__collage" aria-hidden="true">
              <div className="welcome-hero__collage-shape welcome-hero__collage-shape--left" />
              <div className="welcome-hero__collage-shape welcome-hero__collage-shape--center" />
              <div className="welcome-hero__collage-shape welcome-hero__collage-shape--right" />
            </div>
          </div>

          <div className="welcome-hero__center">
            <h1 className="welcome-hero__title">{HERO_CONTENT.title}</h1>
            <p className="welcome-hero__subtitle">{HERO_CONTENT.subtitle}</p>
            <button
              ref={heroCtaRef}
              type="button"
              className="welcome-btn-primary welcome-hero__cta"
              onClick={() => navigate('/Usergate')}
            >
              {HERO_CONTENT.ctaLabel}
            </button>
          </div>

          <div className="welcome-hero__stats">
            {HERO_STATS.map((stat) => (
              <div key={stat.title} className="welcome-hero__stat-card">
                <div className="welcome-hero__stat-title">{stat.title}</div>
                <div className="welcome-hero__stat-desc">
                  {stat.description}
                </div>
              </div>
            ))}
          </div>
        </div>
      </header>

      {/* Липкая плавающая кнопка CTA при прокрутке ниже Hero */}
      <div
        className={`welcome-floating-cta ${showFloatingCta ? 'is-visible' : ''}`}
      >
        <button
          type="button"
          className="welcome-btn-primary welcome-floating-cta__btn"
          onClick={() => navigate('/Usergate')}
        >
          {HERO_CONTENT.floatingCtaLabel}
        </button>
      </div>

      <main className="welcome-main">
        {/* ================================================================= */}
        {/* СЕКЦИЯ 2: ПОЛЕЗНЫЕ ПОДАРКИ ПОСЛЕ ТЕСТА                            */}
        {/* ================================================================= */}
        <section className="welcome-section welcome-gifts">
          <h2 className="welcome-section__title">{GIFTS_SECTION.title}</h2>

          <div className="welcome-gifts__grid">
            {GIFT_CARDS.map((card) => (
              <article
                key={card.id}
                className={`welcome-gifts__card welcome-gifts__card--${card.theme} ${
                  card.layout === 'full' ? 'welcome-gifts__card--full' : ''
                }`}
              >
                <div className="welcome-gifts__content">
                  <h3 className="welcome-gifts__card-title">{card.title}</h3>
                  <p className="welcome-gifts__card-text">{card.description}</p>
                  {card.ctaLabel && (
                    <button
                      type="button"
                      className="welcome-btn-primary welcome-gifts__btn"
                      onClick={() => navigate('/Usergate')}
                    >
                      {card.ctaLabel}
                    </button>
                  )}
                </div>
                <div
                  className={`welcome-placeholder ${
                    card.theme === 'black' ? 'welcome-placeholder--dark' : ''
                  } welcome-gifts__media-${card.mediaVariant}`}
                  aria-hidden="true"
                />
              </article>
            ))}
          </div>
        </section>

        {/* ================================================================= */}
        {/* СЕКЦИЯ 3: КАК ВСЁ ПРОЙДЁТ                                         */}
        {/* ================================================================= */}
        <section className="welcome-section welcome-steps">
          <h2 className="welcome-section__title">{STEPS_SECTION.title}</h2>

          <div className="welcome-steps__list">
            {PROCESS_STEPS.map((step) => (
              <article
                key={step.number}
                className={`welcome-steps__card welcome-steps__card--${step.theme}`}
              >
                <div className="welcome-steps__info">
                  <span className="welcome-steps__badge">{step.number}</span>
                  <h3 className="welcome-steps__title">{step.title}</h3>
                  <p className="welcome-steps__desc">{step.description}</p>
                </div>
                <div
                  className="welcome-placeholder welcome-steps__media"
                  aria-hidden="true"
                />
              </article>
            ))}
          </div>
        </section>

        {/* ================================================================= */}
        {/* СЕКЦИЯ 4: АВТОРЫ ТЕСТА                                            */}
        {/* ================================================================= */}
        <section className="welcome-section welcome-authors">
          <h2 className="welcome-section__title">{AUTHORS_SECTION.title}</h2>

          <div className="welcome-authors__grid">
            {AUTHORS.map((author) => (
              <article key={author.name} className="welcome-authors__card">
                <div
                  className="welcome-placeholder welcome-authors__photo"
                  aria-hidden="true"
                />
                <h3 className="welcome-authors__name">{author.name}</h3>
                <p className="welcome-authors__role">{author.role}</p>
                <p className="welcome-authors__bio">{author.bio}</p>
              </article>
            ))}
          </div>
        </section>

        {/* ================================================================= */}
        {/* СЕКЦИЯ 5: ТЁМНЫЙ БАННЕР ЭКОНОМИИ ВРЕМЕНИ И ДЕНЕГ                  */}
        {/* ================================================================= */}
        <section className="welcome-section welcome-savings">
          <div className="welcome-savings__banner">
            <div className="welcome-savings__lead">
              <h2 className="welcome-savings__title">
                {SAVINGS_SECTION.title}
              </h2>
              <div
                className="welcome-placeholder welcome-placeholder--dark welcome-savings__decor"
                aria-hidden="true"
              />
            </div>

            <div className="welcome-savings__cards">
              {SAVINGS_STATS.map((item) => (
                <div key={item.title} className="welcome-savings__card">
                  <h3 className="welcome-savings__card-title">{item.title}</h3>
                  <p className="welcome-savings__card-desc">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* СЕКЦИЯ 6: ЧАСТО ЗАДАВАЕМЫЕ ВОПРОСЫ                                */}
        {/* ================================================================= */}
        <section className="welcome-section welcome-faq">
          <h2 className="welcome-section__title">{FAQ_SECTION.title}</h2>

          <div className="welcome-faq__list">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIndex === idx
              return (
                <div
                  key={item.question}
                  className={`welcome-faq__item ${isOpen ? 'is-open' : ''}`}
                >
                  <button
                    type="button"
                    className="welcome-faq__trigger"
                    aria-expanded={isOpen}
                    onClick={() => toggleFaq(idx)}
                  >
                    <span className="welcome-faq__question">
                      {item.question}
                    </span>
                    <span className="welcome-faq__icon" aria-hidden="true">
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 16 16"
                        fill="none"
                      >
                        <path
                          d="M3.5 6L8 10.5L12.5 6"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </span>
                  </button>
                  {isOpen && (
                    <div className="welcome-faq__answer">
                      <p>{item.answer}</p>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </section>
      </main>

      {/* =================================================================== */}
      {/* СЕКЦИЯ 7: ФУТЕР                                                     */}
      {/* =================================================================== */}
      <footer className="welcome-footer">
        <div className="welcome-footer__inner">
          <span className="welcome-footer__copy">
            {FOOTER_CONTENT.copyright}
          </span>
          <a
            href={FOOTER_CONTENT.privacyHref}
            className="welcome-footer__link"
            onClick={(e) => e.preventDefault()}
          >
            {FOOTER_CONTENT.privacyLabel}
          </a>
          <Link to="/ExpertGate" className="welcome-footer__link">
            {FOOTER_CONTENT.expertLabel}
          </Link>
        </div>
      </footer>
    </div>
  )
}
