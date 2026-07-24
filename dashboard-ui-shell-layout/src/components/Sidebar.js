import Link from 'next/link';
import { useRouter } from 'next/router';

const NAV_ITEMS = [
  { href: '/', label: 'Dashboard', icon: '📊' },
  { href: '/results', label: 'Results', icon: '📈' },
  { href: '/trends', label: 'Trends', icon: '📉' },
  { href: '/alerts', label: 'Alerts', icon: '🔔' },
  { href: '/settings', label: 'Settings', icon: '⚙️' },
];

export default function Sidebar({ open, onClose }) {
  const router = useRouter();

  return (
    <>
      {open && <div className="sidebar-overlay" onClick={onClose} />}
      <aside className={`sidebar ${open ? 'sidebar--open' : ''}`}>
        <div className="sidebar__brand">
          <span className="sidebar__logo">⚡</span>
          <span className="sidebar__title">BenchDash</span>
        </div>
        <nav className="sidebar__nav">
          {NAV_ITEMS.map(({ href, label, icon }) => (
            <Link
              key={href}
              href={href}
              className={`sidebar__link ${router.pathname === href ? 'sidebar__link--active' : ''}`}
            >
              <span className="sidebar__icon">{icon}</span>
              <span className="sidebar__label">{label}</span>
            </Link>
          ))}
        </nav>
      </aside>
    </>
  );
}