import { useAuth } from '../context/AuthContext';
import ThemeToggle from './ThemeToggle';
import { Icon } from './NavIcons';

/**
 * nav (optional): { items: [[id, label, icon], ...], active, onChange }
 * With nav the sections show in a left sidebar; without it the page is a single column.
 */
export default function DashboardShell({ title, subtitle, cards = [], nav, children }) {
  const { user, logout } = useAuth();
  const name = [user?.firstName, user?.lastName].filter(Boolean).join(' ') || user?.email;

  const body = (
    <>
      <h1 className='text-3xl font-bold text-white mb-1'>{title}</h1>
      <p className='text-dark-text/70 mb-8'>{subtitle}</p>

      {cards.length > 0 && (
        <div className='grid gap-4 sm:grid-cols-2'>
          {cards.map((c) => (
            <div key={c.title} className='glass-card p-5'>
              <div className='flex items-start justify-between gap-3'>
                <h2 className='text-lg font-semibold text-white'>{c.title}</h2>
                <span className='text-xs text-neon-orange border border-neon-orange/40 rounded px-2 py-0.5 whitespace-nowrap'>
                  Coming soon
                </span>
              </div>
              <p className='text-sm text-dark-text/70 mt-2'>{c.text}</p>
            </div>
          ))}
        </div>
      )}

      {children}
    </>
  );

  return (
    <div className='min-h-screen bg-dark-bg'>
      <header className='app-header sticky top-0 z-20 flex items-center justify-between gap-3 px-4 sm:px-6 py-3'>
        <span className='text-xl font-bold gradient-text'>AURA Academy</span>
        <div className='flex items-center gap-3'>
          <ThemeToggle />
          <div className='text-right leading-tight'>
            <div className='text-sm text-dark-text'>{name}</div>
            <div className='text-xs text-neon-cyan capitalize'>{user?.role}</div>
          </div>
          <button className='btn-secondary' style={{ padding: '8px 16px' }} onClick={logout}>
            Sign out
          </button>
        </div>
      </header>

      {nav ? (
        <div className='flex flex-col md:flex-row'>
          <aside className='sidebar md:w-60 md:shrink-0 md:min-h-[calc(100vh-61px)] border-b md:border-b-0 md:border-r'>
            <nav
              className='flex md:flex-col gap-1 p-3 overflow-x-auto md:overflow-visible md:sticky md:top-20'
              aria-label='Dashboard sections'
            >
              {nav.items.map(([id, label, icon]) => (
                <button
                  key={id}
                  type='button'
                  className={`nav-item ${nav.active === id ? 'active' : ''}`}
                  aria-current={nav.active === id ? 'page' : undefined}
                  onClick={() => nav.onChange(id)}
                >
                  <Icon name={icon} />
                  <span>{label}</span>
                </button>
              ))}
            </nav>
          </aside>

          <main className='flex-1 min-w-0 px-4 py-6 md:px-8 md:py-8'>
            <div className='max-w-5xl mx-auto'>{body}</div>
          </main>
        </div>
      ) : (
        <main className='max-w-5xl mx-auto px-6 py-10'>{body}</main>
      )}
    </div>
  );
}
