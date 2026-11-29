import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Logo from './Logo.tsx'
import { clearUser, type User } from '../api.ts'

export type TabId = 'tabHome' | 'tabGarage' | 'tabSessions'

const tabs: { id: TabId; label: string; href: string }[] = [
  { id: 'tabHome', label: 'Home', href: '/home#top' },
  { id: 'tabGarage', label: 'Garage', href: '/home#garage' },
  { id: 'tabSessions', label: 'Sessions', href: '/home#sessions' },
]

function AppHeader({ user, active }: { user: User; active: TabId }) {
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const initials = `${user.firstName?.[0] ?? ''}${user.lastName?.[0] ?? ''}`.toUpperCase()

  const handleLogout = () => {
    clearUser()
    navigate('/')
  }

  return (
        <header className="home-nav">
          <a className="home-brand" href="/" aria-label="Accelly landing page">
            <Logo size="sm" />
          </a>
          <nav className="home-tabs" aria-label="Main">
            {tabs.map((tab) => (
              <a
                key={tab.id}
                id={tab.id}
                href={tab.href}
                className={tab.id === active ? 'home-tab home-tab-active' : 'home-tab'}
                aria-current={tab.id === active ? 'page' : undefined}
              >
                {tab.label}
              </a>
            ))}
          </nav>
          <div className="home-actions">
            <button id="helpButton" type="button" className="icon-button" aria-label="Help">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.6" />
                <path
                  d="M9.6 9.4a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.1-2.4 3.6M12 16.8v.2"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
            </button>
            <div className="avatar-wrap">
              <button
                id="avatarButton"
                type="button"
                className="avatar"
                aria-label="Account menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((open) => !open)}
              >
                {initials || '?'}
              </button>
              {menuOpen && (
                <div className="avatar-menu" role="menu">
                  <div className="avatar-menu-user">
                    <strong>
                      {user.firstName} {user.lastName}
                    </strong>
                    <small>{user.email}</small>
                  </div>
                  <button id="logout" type="button" role="menuitem" className="avatar-menu-item" onClick={handleLogout}>
                    Log out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
  )
}

export default AppHeader
