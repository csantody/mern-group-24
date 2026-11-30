import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import AuthLayout from '../components/AuthLayout.tsx'
import { resetPassword } from '../api.ts'

function ResetPassword() {
  const [searchParams] = useSearchParams()
  const [token] = useState(searchParams.get('token'))

  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    setMessage('')

    if (password.length < 8 || password.length > 128) {
      setError('Password must be between 8 and 128 characters.')
      return
    }
    if (password !== confirm) {
      setError('Passwords do not match.')
      return
    }

    setLoading(true)
    try {
      const { status, data } = await resetPassword(token ?? '', password)
      if (status === 200) {
        setDone(true)
        setMessage(data.message || 'Your password has been reset. You can log in now.')
        setPassword('')
        setConfirm('')
        window.history.replaceState({}, '', '/reset-password')
      } else {
        setError(data.error || 'This reset link is invalid or has expired.')
      }
    } catch {
      setError('Could not reach the server. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      heading="Choose a new password"
      subheading="Pick something you haven&rsquo;t used before. It needs to be 8 to 128 characters."
    >
      <div className="entry-card-header">
        <h2>{done ? 'Password updated' : 'Reset password'}</h2>
        {!done && <p>Enter your new password twice to confirm it.</p>}
      </div>

      {!token && !done ? (
        <div className="entry-form">
          <p className="entry-message entry-message-error" role="alert">
            This page needs the reset link from your email.
          </p>
          <Link id="requestResetLink" to="/forgot-password" className="entry-button entry-button-link">
            Request a reset link
          </Link>
          <p className="entry-switch">
            <Link id="resetToLoginNoToken" to="/login">Back to login</Link>
          </p>
        </div>
      ) : done ? (
        <div className="entry-form">
          <p className="entry-message entry-message-success" role="status">
            {message}
          </p>
          <Link id="resetContinueToLogin" to="/login" className="entry-button entry-button-link">
            Continue to login
          </Link>
        </div>
      ) : (
        <form className="entry-form" onSubmit={handleSubmit}>
          {error && (
            <p className="entry-message entry-message-error" role="alert">
              {error}
            </p>
          )}

          <div className="entry-fields">
            <div className="entry-field">
              <label htmlFor="newPassword">New password</label>
              <input
                id="newPassword"
                type="password"
                autoComplete="new-password"
                placeholder="Enter new password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <div className="entry-field">
              <label htmlFor="confirmPassword">Confirm new password</label>
              <input
                id="confirmPassword"
                type="password"
                autoComplete="new-password"
                placeholder="Type it again"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                required
              />
            </div>
          </div>

          <button id="resetPasswordButton" type="submit" className="entry-button" disabled={loading}>
            {loading ? 'Resetting...' : 'Reset Password'}
          </button>

          <p className="entry-switch">
            <Link id="resetToLogin" to="/login">Back to login</Link>
          </p>
        </form>
      )}
    </AuthLayout>
  )
}

export default ResetPassword
