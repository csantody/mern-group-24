import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import AuthLayout from '../components/AuthLayout.tsx'
import { forgotPassword } from '../api.ts'

function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setMessage('')
    setError('')
    setLoading(true)
    try {
      const { status, data } = await forgotPassword(email.trim())
      if (status === 200) {
        setMessage(data.message || 'If an account exists, password reset instructions will be sent.')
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
      heading="Forgot your password?"
      subheading="Enter the email on your account and we&rsquo;ll send you a link to choose a new password."
    >
      <div className="entry-card-header">
        <h2>Reset your password</h2>
        <p>The link in the email expires in 15 minutes.</p>
      </div>

      <form className="entry-form" onSubmit={handleSubmit}>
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
            <label htmlFor="forgotEmail">Email</label>
            <input
              id="forgotEmail"
              type="email"
              autoComplete="email"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
        </div>

        <button id="sendResetLinkButton" type="submit" className="entry-button" disabled={loading}>
          {loading ? 'Sending...' : 'Send Reset Link'}
        </button>

        <p className="entry-switch">
          Remembered it? <Link id="forgotToLogin" to="/login">Back to login</Link>
        </p>
      </form>
    </AuthLayout>
  )
}

export default ForgotPassword
