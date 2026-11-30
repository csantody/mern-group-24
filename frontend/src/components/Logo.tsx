import './Logo.css'

type LogoProps = {
  size?: 'sm' | 'md'
}

function Logo({ size = 'md' }: LogoProps) {
  return (
    <span className={`logo logo-${size}`}>
      <span className="logo-mark" aria-hidden="true">
        {/* Rim + motion lines, same mark as the mobile app (Figma) */}
        <svg viewBox="0 0 24 24" fill="currentColor">
          <path fillRule="evenodd" d="M22 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-1.4 0a6.6 6.6 0 1 1-13.2 0 6.6 6.6 0 0 1 13.2 0Z" />
          <path fillRule="evenodd" d="M16.8 12a2.8 2.8 0 1 1-5.6 0 2.8 2.8 0 0 1 5.6 0Zm-1.45 0a1.35 1.35 0 1 1-2.7 0 1.35 1.35 0 0 1 2.7 0Z" />
          <path d="M16.3 13.05 21.2 12.7v-1.4l-4.9-.35v2.1ZM14.24 14.52l2.75 4.07 1.22-.7-2.15-4.42-1.82 1.05ZM11.94 13.47l-2.15 4.42 1.22.7 2.75-4.07-1.82-1.05ZM11.7 10.95 6.8 11.3v1.4l4.9.35v-2.1ZM13.76 9.48 11.01 5.41l-1.22.7 2.15 4.42 1.82-1.05ZM16.06 10.53l2.15-4.42-1.22-.7-2.75 4.07 1.82 1.05Z" />
          <path d="M2.1 6.4h2.6a.6.6 0 0 1 0 1.2H2.1a.6.6 0 0 1 0-1.2Zm-1.5 5h3.2a.6.6 0 0 1 0 1.2H.6a.6.6 0 0 1 0-1.2Zm1.5 5h2.6a.6.6 0 0 1 0 1.2H2.1a.6.6 0 0 1 0-1.2Z" />
        </svg>
      </span>
      <span className="logo-word">Accelly</span>
    </span>
  )
}

export default Logo
