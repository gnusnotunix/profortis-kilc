import { useState } from 'react'
import { USER_CONSENT_ITEMS } from './userGateData'

interface UserConsentsProps {
  policyAccepted: boolean
  recordingAccepted: boolean
  onPolicyChange: (checked: boolean) => void
  onRecordingChange: (checked: boolean) => void
  onInteract?: () => void
}

export function UserConsents({
  policyAccepted,
  recordingAccepted,
  onPolicyChange,
  onRecordingChange,
  onInteract,
}: UserConsentsProps) {
  const [openKey, setOpenKey] = useState<'policy' | 'recording' | null>(null)
  const activeModal = USER_CONSENT_ITEMS.find((item) => item.key === openKey)

  return (
    <div className="auth-consents">
      {USER_CONSENT_ITEMS.map((item) => {
        const isPolicy = item.key === 'policy'
        const checked = isPolicy ? policyAccepted : recordingAccepted
        const onChange = isPolicy ? onPolicyChange : onRecordingChange

        return (
          <div key={item.key} className="auth-consents__row">
            <label className="auth-consents__label">
              <input
                type="checkbox"
                checked={checked}
                onChange={(e) => {
                  onInteract?.()
                  onChange(e.target.checked)
                }}
              />
              <span>
                {item.label}
                {item.required ? ' *' : ''}
              </span>
            </label>

            <button
              type="button"
              className="auth-consents__help"
              aria-label={`Подробнее: ${item.label}`}
              onClick={() => {
                onInteract?.()
                setOpenKey(item.key)
              }}
            >
              ?
            </button>
          </div>
        )
      })}

      {activeModal && (
        <div
          className="auth-consent-modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpenKey(null)
          }}
        >
          <div
            className="auth-consent-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="consent-modal-title"
          >
            <h4 id="consent-modal-title" className="auth-consent-modal__title">
              {activeModal.modalTitle}
            </h4>
            <p className="auth-consent-modal__text">{activeModal.modalText}</p>
            <button
              type="button"
              className="auth-consent-modal__close"
              onClick={() => setOpenKey(null)}
            >
              Понятно
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
