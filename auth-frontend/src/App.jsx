
import { useState } from "react";
import "./App.css";

// Existing Express API endpoints.
const API = "/api";

// Your team's existing website currently displays Login at /.
// If the team later provides a separate /login URL,
// update only this constant.
const LOGIN_URL = "https://accelly.helpoasis.org/";

// Allows local development at / and deployment at /auth-demo/.
const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

function pageUrl(path) {
  return `${BASE}${path}`;
}

// Shared API request helper.
async function apiRequest(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers
    }
  });

  const data = await response.json();
  return { response, data };
}

// -------------------------------------------------
// SHARED ACCELLY LAYOUT
// -------------------------------------------------
function AuthLayout({ section, title, children }) {
  return (
    <div className="auth-layout">
      <aside className="brand-panel">
        <div className="brand-logo">
          <div className="brand-icon">✺</div>
          <span>ACCELLY</span>
        </div>

        <div className="brand-content">
          <div className="brand-badge">
            ACCOUNT SECURITY
          </div>

          <h1>
            Your account.
            <br />
            Your control.
          </h1>

          <p className="brand-description">
            Access your ACCELLY account securely,
            recover your password, and keep your
            information protected.
          </p>

          <div className="security-features">
            <div className="security-feature">
              <div className="feature-icon">✉</div>
              <div>
                <h3>Email Verification</h3>
                <p>
                  Confirm your email to activate
                  your account.
                </p>
              </div>
            </div>

            <div className="security-feature">
              <div className="feature-icon">♢</div>
              <div>
                <h3>Secure Password Recovery</h3>
                <p>
                  Reset your password using a
                  time-limited email link.
                </p>
              </div>
            </div>

            <div className="security-feature">
              <div className="feature-icon">✓</div>
              <div>
                <h3>Protected Account Access</h3>
                <p>
                  Verification helps protect
                  your account information.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="brand-footer">
          MERN Group 24 · Account Management
        </div>
      </aside>

      <section className="form-panel">
        <main className="auth-card">
          <div className="eyebrow">{section}</div>
          <h2 className="auth-title">{title}</h2>
          {children}
        </main>
      </section>
    </div>
  );
}

// Reusable Return to Login button.
function ReturnToLogin() {
  return (
    <a className="login-button" href={LOGIN_URL}>
      Return to Login
    </a>
  );
}

// -------------------------------------------------
// FORGOT PASSWORD
// -------------------------------------------------
function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();

    setLoading(true);
    setMessage("");

    try {
      const { response, data } = await apiRequest(
        "/forgot-password",
        {
          method: "POST",
          body: JSON.stringify({ email })
        }
      );

      if (response.ok) {
        setSubmitted(true);
      }

      setMessage(
        data.message ||
        data.error ||
        "Unable to process your request."
      );
    } catch {
      setMessage("Unable to connect to the server.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      section="ACCOUNT RECOVERY"
      title="Forgot Password?"
    >
      {submitted ? (
        <>
          <div className="notice" role="status">
            <div className="notice-icon">✉</div>
            <h3>Check Your Email</h3>
            <p>{message}</p>
            <p>
              If a reset email arrives, open the link
              to choose a new password.
            </p>
          </div>

          <button
            type="button"
            className="secondary-button"
            onClick={() => {
              setSubmitted(false);
              setMessage("");
            }}
          >
            Request Another Link
          </button>

          <ReturnToLogin />
        </>
      ) : (
        <>
          <p className="form-description">
            Enter the email address associated with your
            account. We'll send password recovery
            instructions if an account exists.
          </p>

          <form onSubmit={handleSubmit}>
            <label htmlFor="email">
              Email Address
            </label>

            <input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) =>
                setEmail(event.target.value)
              }
              required
            />

            <button
              className="primary-button"
              type="submit"
              disabled={loading}
            >
              {loading
                ? "Sending..."
                : "Send Reset Link"}
            </button>
          </form>

          {message && (
            <p className="error" role="alert">
              {message}
            </p>
          )}

          <ReturnToLogin />
        </>
      )}
    </AuthLayout>
  );
}

// -------------------------------------------------
// RESET PASSWORD
// -------------------------------------------------
function ResetPassword() {
  const token = new URLSearchParams(
    window.location.search
  ).get("token");

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");

    if (password.length < 8 || password.length > 128) {
      setMessage(
        "Password must be between 8 and 128 characters."
      );
      return;
    }

    if (password !== confirm) {
      setMessage("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const { response, data } = await apiRequest(
        "/reset-password",
        {
          method: "POST",
          body: JSON.stringify({
            token,
            newPassword: password
          })
        }
      );

      setMessage(
        data.message ||
        data.error ||
        "Unable to reset your password."
      );

      if (response.ok) {
        setSuccess(true);
        setPassword("");
        setConfirm("");

        // Remove the single-use token from the address bar.
        window.history.replaceState(
          {},
          "",
          pageUrl("/reset-password")
        );
      }
    } catch {
      setMessage("Unable to connect to the server.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      section="ACCOUNT RECOVERY"
      title="Reset Password"
    >
      {success ? (
        <>
          <div className="notice" role="status">
            <div className="notice-icon">✓</div>
            <h3>Password Changed</h3>
            <p>{message}</p>
            <p>
              Your password has been updated.
              You can now sign in with your new password.
            </p>
          </div>

          <ReturnToLogin />
        </>
      ) : !token ? (
        <>
          <div className="error-notice">
            <h3>Reset Link Required</h3>
            <p>
              This page requires a valid password-reset
              link sent to your email address.
            </p>
          </div>

          <a
            className="primary-link"
            href={pageUrl("/forgot-password")}
          >
            Request a Reset Link
          </a>

          <ReturnToLogin />
        </>
      ) : (
        <>
          <p className="form-description">
            Choose a new password and confirm it below.
            Your password must contain 8–128 characters.
          </p>

          <form onSubmit={handleSubmit}>
            <label htmlFor="newPassword">
              New Password
            </label>

            <input
              id="newPassword"
              type="password"
              autoComplete="new-password"
              placeholder="Enter new password"
              minLength={8}
              maxLength={128}
              value={password}
              onChange={(event) =>
                setPassword(event.target.value)
              }
              required
            />

            <label htmlFor="confirmPassword">
              Confirm New Password
            </label>

            <input
              id="confirmPassword"
              type="password"
              autoComplete="new-password"
              placeholder="Confirm new password"
              value={confirm}
              onChange={(event) =>
                setConfirm(event.target.value)
              }
              required
            />

            <button
              className="primary-button"
              type="submit"
              disabled={loading}
            >
              {loading
                ? "Resetting..."
                : "Reset Password"}
            </button>
          </form>

          {message && (
            <p className="error" role="alert">
              {message}
            </p>
          )}

          <a
            className="text-link"
            href={pageUrl("/forgot-password")}
          >
            Request Another Reset Link
          </a>
        </>
      )}
    </AuthLayout>
  );
}

// -------------------------------------------------
// VERIFY EMAIL
// -------------------------------------------------
function VerifyEmail() {
  const token = new URLSearchParams(
    window.location.search
  ).get("token");

  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleVerification() {
    if (!token || loading) return;

    setLoading(true);
    setMessage("");

    try {
      const { response, data } = await apiRequest(
        `/verify-email?token=${encodeURIComponent(token)}`
      );

      setSuccess(response.ok);
      setMessage(
        data.message ||
        data.error ||
        "Unable to verify your email."
      );

      if (response.ok) {
        window.history.replaceState(
          {},
          "",
          pageUrl("/verify-email")
        );
      }
    } catch {
      setMessage("Unable to connect to the server.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      section="ACCOUNT VERIFICATION"
      title="Verify Your Email"
    >
      {success ? (
        <>
          <div className="notice" role="status">
            <div className="notice-icon">✓</div>
            <h3>Email Verified!</h3>
            <p>{message}</p>
            <p>
              Your email has been confirmed.
              You can now sign in to your account.
            </p>
          </div>

          <ReturnToLogin />
        </>
      ) : !token ? (
        <>
          <div className="error-notice">
            <h3>Verification Link Required</h3>
            <p>
              Open the verification link sent to your
              email address to complete this step.
            </p>
          </div>

          <ReturnToLogin />
        </>
      ) : (
        <>
          <p className="form-description">
            Confirm your email address to finish
            activating your ACCELLY account.
          </p>

          <button
            className="primary-button"
            type="button"
            onClick={handleVerification}
            disabled={loading}
          >
            {loading
              ? "Verifying..."
              : "Verify My Email"}
          </button>

          {message && (
            <div className="error-notice" role="alert">
              <p>{message}</p>
            </div>
          )}

          {message && (
            <ReturnToLogin />
          )}
        </>
      )}
    </AuthLayout>
  );
}

// -------------------------------------------------
// ROUTE SELECTION
// -------------------------------------------------
export default function App() {
  let path = window.location.pathname;

  // Remove /auth-demo when deployed on DigitalOcean.
  if (BASE && path.startsWith(`${BASE}/`)) {
    path = path.slice(BASE.length);
  }

  if (path === "/forgot-password") {
    return <ForgotPassword />;
  }

  if (path === "/reset-password") {
    return <ResetPassword />;
  }

  if (path === "/verify-email") {
    return <VerifyEmail />;
  }

  // Only shown when opening the standalone project's root.
  // This is not the team's Login, Register, or Homepage.
  return (
    <AuthLayout
      section="ACCELLY ACCOUNT SUPPORT"
      title="Account Security"
    >
      <p className="form-description">
        Manage account recovery and email verification.
      </p>

      <nav className="page-links">
        <a href={pageUrl("/forgot-password")}>
          Forgot Password
        </a>

        <ReturnToLogin />
      </nav>

      <p className="hint">
        Password-reset and verification pages open
        using secure links sent to your email.
      </p>
    </AuthLayout>
  );
}
