import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import AuthLayout from '../components/AuthLayout.tsx'
import { resendVerification } from '../api.ts'

function CheckEmail() {
  const location = useLocation()
  const justRegistered = location.state?.registered === true
  const emailFailed = location.state?.emailFailed === true

  const [email, setEmail] = useState<string>(location.state?.email ?? '')
  const [message, setMessage] = useState('')
  const [error, setError] = useState(
    emailFailed ? 'Your account was created, but we couldn’t send the verification email. Send it again below.' : '',
  )
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setMessage('')
    setError('')
    setLoading(true)
    try {
      const { status, data } = await resendVerification(email.trim())
      if (status === 200) {
        setMessage(data.message || 'If verification is needed, a new email will be sent.')
      } else {
        setError(data.error || 'Something went wrong. Please try again.')
      }
    } catch {
      setError('Could not reach the server. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      heading="Verify your email"
      subheading="We need to confirm your email address before you can log in to Accelly."
    >
      <div className="entry-card-header">
        <h2>Check your inbox</h2>
        <p>Click the link in the email we sent you. Didn&rsquo;t get it? Send it again.</p>
      </div>

      <form className="entry-form" onSubmit={handleSubmit}>
        {justRegistered && !emailFailed && (
          <p className="entry-message entry-message-success" role="status">
            Account created. A verification link is on its way to your email.
          </p>
        )}
        {message && (
          <p className="entry-message entry-message-success" role="status">
            {message}
          </p>
        )}
        {error && (
          <p className="entry-message entry-message-error" role="alert">
            {error}
          </p>
        )}

        <div className="entry-fields">
          <div className="entry-field">
            <label htmlFor="verifyEmail">Email</label>
            <input
              id="verifyEmail"
              type="email"
              autoComplete="email"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
        </div>

        <button id="sendVerificationButton" type="submit" className="entry-button" disabled={loading}>
          {loading ? 'Sending...' : 'Send Email'}
        </button>

        <p className="entry-switch">
          Already verified? <Link id="checkEmailToLogin" to="/login">Log in</Link>
        </p>
      </form>
    </AuthLayout>
  )
}

export default CheckEmail
