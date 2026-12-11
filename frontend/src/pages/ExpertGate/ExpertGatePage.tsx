import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { IS_MOCK_API } from '../../api/auth'
import { EXPERT_GATE_COPY } from './expertGateData'
import { ExpertLoginForm } from './ExpertLoginForm'
import { ExpertForgotForm, ExpertVerifyForm } from './ExpertRecoveryScreens'
import { ExpertRegisterForm } from './ExpertRegisterForm'
import './ExpertGate.scss'

type ExpertScreen = 'main' | 'verify' | 'forgot' | 'submitted'

export function ExpertGatePage() {
  const [searchParams] = useSearchParams()
  const defaultMode =
    searchParams.get('mode') === 'register' ? 'register' : 'login'
  return <ExpertGateContent key={defaultMode} defaultMode={defaultMode} />
}

function ExpertGateContent({
  defaultMode,
}: {
  defaultMode: 'login' | 'register'
}) {
  const [mode, setMode] = useState<'login' | 'register'>(defaultMode)
  const [screen, setScreen] = useState<ExpertScreen>('main')
  const [prefillIdentifier, setPrefillIdentifier] = useState('')
  const [verifyEmailAddr, setVerifyEmailAddr] = useState('')

  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [infoMsg, setInfoMsg] = useState<string | null>(null)

  return (
    <div className="expert-gate">
      {/* ЛЕВАЯ СТРОГАЯ ПАНЕЛЬ (Тёмный графит #141518) */}
      <aside className="expert-gate__sidebar">
        <div className="expert-gate__sidebar-top">
          <Link to="/welcome" className="expert-gate__brand">
            {EXPERT_GATE_COPY.brand}
          </Link>
          <span className="expert-gate__badge">
            {EXPERT_GATE_COPY.portalBadge}
          </span>
        </div>

        <div className="expert-gate__sidebar-body">
          <h1 className="expert-gate__sidebar-title">
            {EXPERT_GATE_COPY.sidebarTitle}
          </h1>
          <p className="expert-gate__sidebar-subtitle">
            {EXPERT_GATE_COPY.sidebarSubtitle}
          </p>

          <ul className="expert-gate__pillars">
            {EXPERT_GATE_COPY.pillars.map((pillar) => (
              <li key={pillar.num} className="expert-gate__pillar">
                <span className="expert-gate__pillar-num">{pillar.num}</span>
                <div>
                  <div className="expert-gate__pillar-title">
                    {pillar.title}
                  </div>
                  <div className="expert-gate__pillar-text">{pillar.text}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="expert-gate__sidebar-footer">
          <p className="expert-gate__security-note">
            {EXPERT_GATE_COPY.securityNote}
          </p>
          <Link to="/Usergate" className="expert-gate__student-link">
            {EXPERT_GATE_COPY.studentGateLink}
          </Link>
        </div>
      </aside>

      {/* ПРАВАЯ РАБОЧАЯ ОБЛАСТЬ */}
      <main className="expert-gate__workspace">
        <div className="expert-gate__card">
          {screen === 'main' && (
            <div className="expert-gate__tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                className={`expert-gate__tab ${mode === 'login' ? 'is-active' : ''}`}
                onClick={() => {
                  setMode('login')
                  setErrorMsg(null)
                  setInfoMsg(null)
                }}
              >
                {EXPERT_GATE_COPY.tabs.login}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                className={`expert-gate__tab ${mode === 'register' ? 'is-active' : ''}`}
                onClick={() => {
                  setMode('register')
                  setErrorMsg(null)
                  setInfoMsg(null)
                }}
              >
                {EXPERT_GATE_COPY.tabs.register}
              </button>
            </div>
          )}

          {IS_MOCK_API && (
            <div className="expert-gate__mock-note">
              {EXPERT_GATE_COPY.mockHint}
            </div>
          )}

          {errorMsg && (
            <div
              className="expert-gate__alert expert-gate__alert--error"
              role="alert"
            >
              {errorMsg}
            </div>
          )}

          {infoMsg && (
            <div className="expert-gate__alert expert-gate__alert--info">
              {infoMsg}
            </div>
          )}

          {screen === 'verify' && (
            <ExpertVerifyForm
              targetEmail={verifyEmailAddr}
              onError={setErrorMsg}
              onInfo={setInfoMsg}
              onVerified={() => setScreen('submitted')}
              onBackToLogin={() => {
                setScreen('main')
                setMode('login')
              }}
            />
          )}

          {screen === 'submitted' && (
            <div className="expert-gate__form">
              <h2 className="expert-gate__heading">
                {EXPERT_GATE_COPY.submitted.title}
              </h2>
              <p className="expert-gate__subtext">
                {EXPERT_GATE_COPY.submitted.subtitle}
              </p>
              <button
                type="button"
                className="expert-gate__submit"
                onClick={() => {
                  setScreen('main')
                  setMode('login')
                }}
              >
                {EXPERT_GATE_COPY.submitted.toLogin}
              </button>
            </div>
          )}

          {screen === 'forgot' && (
            <ExpertForgotForm
              onError={setErrorMsg}
              onInfo={setInfoMsg}
              onResetSuccess={() => {
                setScreen('main')
                setMode('login')
                setInfoMsg(EXPERT_GATE_COPY.forgot.successMessage)
              }}
              onBackToLogin={() => {
                setScreen('main')
                setMode('login')
              }}
            />
          )}

          {screen === 'main' && mode === 'login' && (
            <ExpertLoginForm
              key={prefillIdentifier}
              initialIdentifier={prefillIdentifier}
              onError={setErrorMsg}
              onInfo={setInfoMsg}
              onOpenForgot={() => {
                setScreen('forgot')
                setErrorMsg(null)
              }}
              onRequireVerify={(email) => {
                setVerifyEmailAddr(email)
                setScreen('verify')
              }}
            />
          )}

          {screen === 'main' && mode === 'register' && (
            <ExpertRegisterForm
              onError={setErrorMsg}
              onRegisteredActive={(phone) => {
                setMode('login')
                setPrefillIdentifier(phone)
                setInfoMsg('Аккаунт создан. Теперь войдите в аккаунт.')
              }}
              onRequireVerify={(email) => {
                setVerifyEmailAddr(email)
                setScreen('verify')
              }}
            />
          )}
        </div>
      </main>
    </div>
  )
}
