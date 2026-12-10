interface UserRoadProps {
  steps: readonly [string, string]
  activeStep: 1 | 2
}

export function UserRoad({ steps, activeStep }: UserRoadProps) {
  return (
    <nav className="auth-road" aria-label="Этапы">
      <div
        className={`auth-road__step ${activeStep >= 1 ? 'is-active' : ''} ${
          activeStep > 1 ? 'is-done' : ''
        }`}
      >
        <span className="auth-road__dot">1</span>
        <span className="auth-road__label">{steps[0]}</span>
      </div>

      <div
        className={`auth-road__line ${activeStep === 2 ? 'is-filled' : ''}`}
        aria-hidden="true"
      />

      <div
        className={`auth-road__step ${activeStep === 2 ? 'is-active' : ''}`}
      >
        <span className="auth-road__dot">2</span>
        <span className="auth-road__label">{steps[1]}</span>
      </div>
    </nav>
  )
}
