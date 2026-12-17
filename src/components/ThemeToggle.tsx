import type { Theme } from '../theme'

export default function ThemeToggle({ theme, onToggle }: { theme: Theme; onToggle(): void }) {
  const label = `Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`
  return (
    <button type="button" className="theme-toggle" aria-label={label} title={label} onClick={onToggle}>
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        {theme === 'dark' ? (
          <g stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="12" cy="12" r="4" fill="currentColor" />
            <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
          </g>
        ) : (
          <path fill="currentColor" d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z" />
        )}
      </svg>
      <span className="menu-only">{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
    </button>
  )
}
