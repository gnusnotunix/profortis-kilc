import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { IS_MOCK_API } from '../../api/auth'
import { AnimatedCharacters, type CharacterState } from './AnimatedCharacters'
import { USER_GATE_COPY } from './userGateData'
import { UserLoginForm } from './UserLoginForm'
import { UserForgotForm, UserVerifyForm } from './UserRecoveryScreens'
import { UserRegisterForm } from './UserRegisterForm'
import { UserRoad } from './UserRoad'
import './UserGate.scss'

type GateScreen = 'main' | 'verify' | 'forgot'

export function UserGatePage() {
  const [searchParams] = useSearchParams()
  const defaultMode = searchParams.get('mode') === 'login' ? 'login' : 'register'
  return <UserGateContent key={defaultMode} defaultMode={defaultMode} />
}

function UserGateContent({ defaultMode }: { defaultMode: 'login' | 'register' }) {
  const [mode, setMode] = useState<'login' | 'register'>(defaultMode)
  const [screen, setScreen] = useState<GateScreen>('main')
  const [activeRoadStep, setActiveRoadStep] = useState<1 | 2>(1)

  const [prefillIdentifier, setPrefillIdentifier] = useState('')
  const [verifyTargetEmail, setVerifyTargetEmail] = useState('')
  const [verifyTargetPhone, setVerifyTargetPhone] = useState('')

  const [keystrokeTick, setKeystrokeTick] = useState(0)
  const [showPassword, setShowPassword] = useState(false)
  const [focusedField, setFocusedField] = useState<'none' | 'text' | 'password'>(
    'none',
  )
  const [hasErrorMood, setHasErrorMood] = useState(false)
  const [isSuccessMood, setIsSuccessMood] = useState(false)

  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [infoMsg, setInfoMsg] = useState<string | null>(null)

  useEffect(() => {
    if (!hasErrorMood) return
    const timer = window.setTimeout(() => setHasErrorMood(false), 2500)
    return () => window.clearTimeout(timer)
  }, [hasErrorMood])

  const triggerPulse = () => {
    setKeystrokeTick((k) => k + 1)
    if (hasErrorMood) setHasErrorMood(false)
  }

  const handleError = (msg: string | null) => {
    setErrorMsg(msg)
    if (msg) setHasErrorMood(true)
  }

  const characterState: CharacterState = showPassword
    ? 'passwordVisible'
    : hasErrorMood
      ? 'error'
      : isSuccessMood
        ? 'success'
        : focusedField === 'password'
          ? 'typingPassword'
          : focusedField === 'text'
            ? 'typingEmail'
            : 'tracking'

  const roadSteps =
    mode === 'login' ? USER_GATE_COPY.road.login : USER_GATE_COPY.road.register

  return (
    <div className="auth-gate">
      <section className="auth-gate__stage">
        <div className="auth-gate__stage-top">
          <Link to="/welcome" className="auth-gate__brand">
            {USER_GATE_COPY.brand}
          </Link>

          <Link to="/ExpertGate" className="auth-gate__role-link">
            {USER_GATE_COPY.roleSwitch.toExpert}
          </Link>
        </div>

        <AnimatedCharacters
          state={characterState}
          keystrokeTick={keystrokeTick}
        />
      </section>

      <section className="auth-gate__panel">
        <div
          className="auth-gate__card"
          onFocusCapture={(e) => {
            const target = e.target
            if (
              target instanceof HTMLInputElement ||
              target instanceof HTMLTextAreaElement ||
              target instanceof HTMLSelectElement
            ) {
              setFocusedField(
                target instanceof HTMLInputElement && target.type === 'password'
                  ? 'password'
                  : 'text',
              )
            }
          }}
          onBlurCapture={(e) => {
            const next = e.relatedTarget as Node | null
            if (!next || !e.currentTarget.contains(next)) {
              setFocusedField('none')
            }
          }}
        >
          {screen === 'main' && (
            <>
              <div className="auth-gate__tabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'login'}
                  className={`auth-gate__tab ${mode === 'login' ? 'is-active' : ''}`}
                  onClick={() => {
                    triggerPulse()
                    setMode('login')
                    setActiveRoadStep(1)
                    setErrorMsg(null)
                    setShowPassword(false)
                  }}
                >
                  {USER_GATE_COPY.tabs.login}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'register'}
                  className={`auth-gate__tab ${mode === 'register' ? 'is-active' : ''}`}
                  onClick={() => {
                    triggerPulse()
                    setMode('register')
                    setActiveRoadStep(1)
                    setErrorMsg(null)
                    setShowPassword(false)
                  }}
                >
                  {USER_GATE_COPY.tabs.register}
                </button>
              </div>

              <UserRoad steps={roadSteps} activeStep={activeRoadStep} />
            </>
          )}

          {IS_MOCK_API && (
            <div className="auth-gate__mock-note">
              {USER_GATE_COPY.mockHint}
            </div>
          )}

          {errorMsg && (
            <div
              className="auth-gate__alert auth-gate__alert--error"
              role="alert"
            >
              {errorMsg}
            </div>
          )}

          {infoMsg && (
            <div className="auth-gate__alert auth-gate__alert--info">
              {infoMsg}
            </div>
          )}

          {screen === 'verify' && (
            <UserVerifyForm
              targetEmail={verifyTargetEmail}
              onTriggerPulse={triggerPulse}
              onError={handleError}
              onInfo={setInfoMsg}
              onSuccessMood={() => setIsSuccessMood(true)}
              onVerified={() => {
                setScreen('main')
                setMode('login')
                setActiveRoadStep(1)
                setPrefillIdentifier(verifyTargetEmail || verifyTargetPhone)
                setInfoMsg('Email подтверждён. Теперь войдите в аккаунт.')
              }}
              onBackToLogin={() => {
                triggerPulse()
                setScreen('main')
                setMode('login')
                setActiveRoadStep(1)
              }}
            />
          )}

          {screen === 'forgot' && (
            <UserForgotForm
              onTriggerPulse={triggerPulse}
              onError={handleError}
              onInfo={setInfoMsg}
              onResetSuccess={() => {
                setScreen('main')
                setMode('login')
                setActiveRoadStep(1)
                setInfoMsg(USER_GATE_COPY.forgot.successMessage)
              }}
              onBackToLogin={() => {
                triggerPulse()
                setScreen('main')
                setMode('login')
                setActiveRoadStep(1)
              }}
            />
          )}

          {screen === 'main' && mode === 'login' && (
            <UserLoginForm
              key={prefillIdentifier}
              initialIdentifier={prefillIdentifier}
              showPassword={showPassword}
              onToggleShowPassword={() => setShowPassword((prev) => !prev)}
              onStepChange={setActiveRoadStep}
              onTriggerPulse={triggerPulse}
              onError={handleError}
              onInfo={setInfoMsg}
              onSuccessMood={() => setIsSuccessMood(true)}
              onOpenForgot={() => {
                triggerPulse()
                setScreen('forgot')
                setErrorMsg(null)
              }}
              onRequireVerify={(email, phone) => {
                setVerifyTargetEmail(email)
                setVerifyTargetPhone(phone)
                setScreen('verify')
              }}
            />
          )}

          {screen === 'main' && mode === 'register' && (
            <UserRegisterForm
              showPassword={showPassword}
              onToggleShowPassword={() => setShowPassword((prev) => !prev)}
              onStepChange={setActiveRoadStep}
              onTriggerPulse={triggerPulse}
              onError={handleError}
              onSuccessMood={() => setIsSuccessMood(true)}
              onRegisteredActive={(phone) => {
                setMode('login')
                setActiveRoadStep(1)
                setPrefillIdentifier(phone)
                setInfoMsg(
                  'Аккаунт создан! Войдите по номеру телефона и паролю.',
                )
              }}
              onRequireVerify={(email, phone) => {
                setVerifyTargetEmail(email)
                setVerifyTargetPhone(phone)
                setScreen('verify')
              }}
            />
          )}
        </div>
      </section>
    </div>
  )
}
