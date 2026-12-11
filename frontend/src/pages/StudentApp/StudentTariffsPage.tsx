import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../../context/useAuth'
import { formatDateTimeInTz } from '../../utils/format'
import {
  setStudentDemoTariff,
  useStudentDemoTariff,
} from '../../utils/studentAvatar'
import { PAID_TARIFF_PLANS } from './studentData'
import './StudentTariffsPage.scss'

type TariffStep = 'select' | 'checkout' | 'success'
type PaymentMethod = 'card' | 'kaspi'
type PaidPlanKey = (typeof PAID_TARIFF_PLANS)[number]['key']

function formatCardNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 16)
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ')
}

function formatExpiry(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4)
  if (digits.length <= 2) return digits
  return `${digits.slice(0, 2)}/${digits.slice(2)}`
}

export function StudentTariffsPage() {
  const { user } = useAuth()
  const activeDemoTariff = useStudentDemoTariff(user?.id)
  const timezone = user?.timezone || 'Asia/Almaty'

  const [step, setStep] = useState<TariffStep>('select')
  const [selectedKey, setSelectedKey] = useState<PaidPlanKey>(
    activeDemoTariff?.key || '240k',
  )
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('card')

  const [cardNumber, setCardNumber] = useState('')
  const [cardExpiry, setCardExpiry] = useState('')
  const [cardCvc, setCardCvc] = useState('')
  const [cardHolder, setCardHolder] = useState('')

  const [isProcessing, setIsProcessing] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [receiptNumber, setReceiptNumber] = useState('')
  const [activatedUntil, setActivatedUntil] = useState('')

  const selectedPlan =
    PAID_TARIFF_PLANS.find((p) => p.key === selectedKey) ?? PAID_TARIFF_PLANS[0]

  const fillTestCard = () => {
    setCardNumber('4400 4301 2345 6789')
    setCardExpiry('12/28')
    setCardCvc('777')
    setCardHolder('STUDENT PRO')
    setErrorMsg(null)
  }

  const completeSimulatedPayment = () => {
    if (!user?.id || isProcessing) return
    setIsProcessing(true)
    setErrorMsg(null)

    window.setTimeout(() => {
      const now = new Date()
      const expires = new Date(now)
      expires.setMonth(expires.getMonth() + 6)

      setStudentDemoTariff(user.id, {
        key: selectedPlan.key,
        title: selectedPlan.title,
        priceLabel: selectedPlan.priceLabel,
        activatedAt: now.toISOString(),
        expiresAt: expires.toISOString(),
      })

      setReceiptNumber(`PF-${Math.floor(100000 + Math.random() * 900000)}`)
      setActivatedUntil(expires.toISOString())
      setCardNumber('')
      setCardExpiry('')
      setCardCvc('')
      setCardHolder('')
      setIsProcessing(false)
      setStep('success')
    }, 800)
  }

  const handleCheckoutSubmit = (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)

    if (paymentMethod === 'card') {
      const digits = cardNumber.replace(/\D/g, '')
      if (digits.length !== 16) {
        setErrorMsg('Введите 16-значный номер карты.')
        return
      }
      if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(cardExpiry)) {
        setErrorMsg('Укажите срок действия карты в формате ММ/ГГ.')
        return
      }
      if (!/^\d{3}$/.test(cardCvc)) {
        setErrorMsg('Введите 3-значный CVC код.')
        return
      }
      if (!cardHolder.trim()) {
        setErrorMsg('Укажите имя владельца карты.')
        return
      }
    }

    completeSimulatedPayment()
  }

  return (
    <div className="tariffs-page">
      <div className="tariffs-page__top">
        <Link to="/student/profile" className="tariffs-page__back">
          ← Назад в профиль
        </Link>
        <div className="tariffs-page__current-pill">
          Текущий тариф:{' '}
          <strong>
            {activeDemoTariff?.priceLabel ?? 'Бесплатный тариф · 0 ₸'}
          </strong>
        </div>
      </div>

      <header className="tariffs-page__header">
        <h1>Выбор тарифа</h1>
        <p>
          Подключите полугодовую подписку для доступа к индивидуальным платным
          урокам с профориентологами.
        </p>
      </header>

      {step === 'select' && (
        <div className="tariffs-page__select">
          <div className="tariffs-page__grid">
            {PAID_TARIFF_PLANS.map((plan) => {
              const isSelected = selectedKey === plan.key
              const isActive = activeDemoTariff?.key === plan.key
              return (
                <button
                  key={plan.key}
                  type="button"
                  className={`tariffs-plan ${isSelected ? 'is-selected' : ''}`}
                  onClick={() => setSelectedKey(plan.key)}
                >
                  <div className="tariffs-plan__head">
                    <span className="tariffs-plan__title">{plan.title}</span>
                    {isActive && (
                      <span className="tariffs-plan__badge">Активен</span>
                    )}
                  </div>
                  <div className="tariffs-plan__price">{plan.priceLabel}</div>
                  <ul className="tariffs-plan__features">
                    {plan.features.map((feat) => (
                      <li key={feat}>{feat}</li>
                    ))}
                  </ul>
                </button>
              )
            })}
          </div>

          <div className="tariffs-page__free-note">
            <span>Бесплатный тариф · 0 ₸</span> — уроки с профориентологами не
            включены.
          </div>

          <div className="tariffs-page__actions">
            <button
              type="button"
              className="tariffs-btn tariffs-btn--primary"
              onClick={() => setStep('checkout')}
            >
              Перейти к оплате
            </button>
          </div>
        </div>
      )}

      {step === 'checkout' && (
        <div className="tariffs-checkout">
          <div className="tariffs-checkout__demo-banner">
            Демо-оплата: платёж вымышленный, реальные средства не списываются.
          </div>

          <div className="tariffs-checkout__layout">
            <form
              className="tariffs-checkout__form-card"
              onSubmit={handleCheckoutSubmit}
            >
              <div className="tariffs-checkout__methods" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={paymentMethod === 'card'}
                  className={`tariffs-checkout__method ${paymentMethod === 'card' ? 'is-active' : ''}`}
                  onClick={() => {
                    setPaymentMethod('card')
                    setErrorMsg(null)
                  }}
                >
                  Банковская карта
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={paymentMethod === 'kaspi'}
                  className={`tariffs-checkout__method ${paymentMethod === 'kaspi' ? 'is-active' : ''}`}
                  onClick={() => {
                    setPaymentMethod('kaspi')
                    setErrorMsg(null)
                  }}
                >
                  Kaspi QR (демо)
                </button>
              </div>

              {paymentMethod === 'card' ? (
                <>
                  <div className="tariffs-card-preview" aria-hidden="true">
                    <div className="tariffs-card-preview__top">
                      <span>PROFORTIS PAY</span>
                      <span>DEMO</span>
                    </div>
                    <div className="tariffs-card-preview__num">
                      {cardNumber || '•••• •••• •••• ••••'}
                    </div>
                    <div className="tariffs-card-preview__bottom">
                      <span>{cardHolder || 'STUDENT NAME'}</span>
                      <span>{cardExpiry || 'MM/YY'}</span>
                    </div>
                  </div>

                  <div className="tariffs-checkout__quick-fill">
                    <button
                      type="button"
                      className="tariffs-link-btn"
                      onClick={fillTestCard}
                    >
                      Заполнить тестовой картой
                    </button>
                  </div>

                  <label className="tariffs-field">
                    <span>Номер карты</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="4400 4301 2345 6789"
                      value={cardNumber}
                      onChange={(e) =>
                        setCardNumber(formatCardNumber(e.target.value))
                      }
                    />
                  </label>

                  <div className="tariffs-checkout__row-2">
                    <label className="tariffs-field">
                      <span>Срок действия</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="12/28"
                        value={cardExpiry}
                        onChange={(e) =>
                          setCardExpiry(formatExpiry(e.target.value))
                        }
                      />
                    </label>
                    <label className="tariffs-field">
                      <span>CVC</span>
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={3}
                        placeholder="777"
                        value={cardCvc}
                        onChange={(e) =>
                          setCardCvc(
                            e.target.value.replace(/\D/g, '').slice(0, 3),
                          )
                        }
                      />
                    </label>
                  </div>

                  <label className="tariffs-field">
                    <span>Владелец карты</span>
                    <input
                      type="text"
                      placeholder="STUDENT PRO"
                      value={cardHolder}
                      onChange={(e) =>
                        setCardHolder(e.target.value.toUpperCase())
                      }
                    />
                  </label>
                </>
              ) : (
                <div className="tariffs-kaspi">
                  <svg
                    width="156"
                    height="156"
                    viewBox="0 0 120 120"
                    fill="none"
                    aria-label="Демо QR-код"
                  >
                    <rect width="120" height="120" rx="12" fill="#f7f8fa" />
                    <rect x="14" y="14" width="32" height="32" rx="4" stroke="#141518" strokeWidth="6" />
                    <rect x="24" y="24" width="12" height="12" fill="#fd4b4b" />
                    <rect x="74" y="14" width="32" height="32" rx="4" stroke="#141518" strokeWidth="6" />
                    <rect x="84" y="24" width="12" height="12" fill="#141518" />
                    <rect x="14" y="74" width="32" height="32" rx="4" stroke="#141518" strokeWidth="6" />
                    <rect x="24" y="84" width="12" height="12" fill="#141518" />
                    <path d="M56 16h8v16h-8V16Zm0 28h16v8H56v-8Zm-4 14h24v8H52v-8Zm26 16h24v8H78v-8Zm-22 10h14v20H56V84Zm24 12h24v10H80V96Z" fill="#141518" />
                  </svg>
                  <p>
                    Нажмите кнопку оплаты ниже, чтобы подтвердить вымышленный
                    перевод по Kaspi QR.
                  </p>
                </div>
              )}

              {errorMsg && (
                <div className="tariffs-alert" role="alert">
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                className="tariffs-btn tariffs-btn--primary"
                disabled={isProcessing}
              >
                {isProcessing
                  ? 'Проводим оплату...'
                  : `Оплатить ${selectedPlan.amountLabel}`}
              </button>
            </form>

            <aside className="tariffs-checkout__summary">
              <h2>Детали заказа</h2>
              <div className="tariffs-checkout__summary-row">
                <span>Тариф</span>
                <strong>{selectedPlan.title}</strong>
              </div>
              <div className="tariffs-checkout__summary-row">
                <span>Срок действия</span>
                <strong>{selectedPlan.periodLabel}</strong>
              </div>
              <div className="tariffs-checkout__summary-total">
                <span>Итого к оплате</span>
                <strong>{selectedPlan.amountLabel}</strong>
              </div>
              <button
                type="button"
                className="tariffs-btn tariffs-btn--secondary"
                disabled={isProcessing}
                onClick={() => {
                  setStep('select')
                  setErrorMsg(null)
                }}
              >
                Изменить тариф
              </button>
            </aside>
          </div>
        </div>
      )}

      {step === 'success' && (
        <div className="tariffs-success">
          <div className="tariffs-success__icon" aria-hidden="true">
            ✓
          </div>
          <h2>Тариф подключён!</h2>
          <p>
            Вымышленная оплата прошла успешно. Номер квитанции:{' '}
            <strong>{receiptNumber}</strong>.
          </p>
          <div className="tariffs-success__meta">
            <span>{selectedPlan.title}</span>
            {activatedUntil && (
              <span>
                Действует до {formatDateTimeInTz(activatedUntil, timezone)}
              </span>
            )}
          </div>
          <div className="tariffs-success__actions">
            <Link
              to="/student/profile"
              className="tariffs-btn tariffs-btn--primary"
            >
              Вернуться в профиль
            </Link>
            <Link
              to="/student/catalog"
              className="tariffs-btn tariffs-btn--secondary"
            >
              Перейти в каталог
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
