import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import AuthLayout from '../components/AuthLayout.tsx'
import { verifyEmail } from '../api.ts'

type VerifyState = 'checking' | 'success' | 'failed'

function VerifyEmail() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const started = useRef(false)

  const [state, setState] = useState<VerifyState>(token ? 'checking' : 'failed')
  const [message, setMessage] = useState(token ? '' : 'This verification link is missing its token.')

  useEffect(() => {
    if (!token || started.current) return
    started.current = true
    verifyEmail(token)
      .then(({ status, data }) => {
        if (status === 200) {
          setState('success')
          setMessage(data.message || 'Email verified successfully. You may now log in.')
          window.history.replaceState({}, '', '/verify-email')
        } else {
          setState('failed')
          setMessage(data.error || 'This verification link is invalid or has expired.')
        }
      })
      .catch(() => {
        setState('failed')
        setMessage('Could not reach the server. Please try again.')
      })
  }, [token])

  const title =
    state === 'checking'
      ? 'Verifying...'
      : state === 'success'
        ? 'Email successfully verified'
        : 'Email unsuccessfully verified'

  return (
    <AuthLayout
      heading="Email verification"
      subheading="Confirming your email address keeps your Accelly account secure."
    >
      <div className="entry-card-header">
        <h2>{title}</h2>
        {state === 'checking' && <p>Hang tight while we confirm your email.</p>}
      </div>

      <div className="entry-form">
        {message && (
          <p
            className={`entry-message ${state === 'success' ? 'entry-message-success' : 'entry-message-error'}`}
            role={state === 'success' ? 'status' : 'alert'}
          >
            {message}
          </p>
        )}

        {state !== 'checking' && (
          <Link id="continueToLogin" to="/login" className="entry-button entry-button-link">
            Continue to login
          </Link>
        )}

        {state === 'failed' && (
          <p className="entry-switch">
            Need a new link? <Link id="resendFromVerify" to="/check-email">Send another email</Link>
          </p>
        )}
      </div>
    </AuthLayout>
  )
}

export default VerifyEmail
