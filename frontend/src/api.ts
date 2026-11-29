export type User = {
  id: string
  firstName: string
  lastName: string
  login: string
  email: string
  role: string
}

export type NewUser = {
  firstName: string
  lastName: string
  email: string
  login: string
  password: string
}

async function postJson(path: string, body: object) {
  const res = await fetch('/api' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  return { status: res.status, data }
}

async function getJson(path: string) {
  const res = await fetch('/api' + path)
  const data = await res.json().catch(() => ({}))
  return { status: res.status, data }
}

export function loginUser(login: string, password: string) {
  return postJson('/login', { login, password })
}

export function registerUser(newUser: NewUser) {
  return postJson('/register', newUser)
}

export function resendVerification(email: string) {
  return postJson('/resend-verification', { email })
}

export function verifyEmail(token: string) {
  return getJson('/verify-email?token=' + encodeURIComponent(token))
}

export function forgotPassword(email: string) {
  return postJson('/forgot-password', { email })
}

export function resetPassword(token: string, newPassword: string) {
  return postJson('/reset-password', { token, newPassword })
}

export function saveUser(user: User) {
  localStorage.setItem('user', JSON.stringify(user))
}

export function getUser(): User | null {
  const saved = localStorage.getItem('user')
  return saved ? JSON.parse(saved) : null
}

export function clearUser() {
  localStorage.removeItem('user')
}