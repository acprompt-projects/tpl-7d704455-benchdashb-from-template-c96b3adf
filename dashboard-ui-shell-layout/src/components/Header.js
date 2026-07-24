import { useTheme } from '../context/ThemeContext';

export default function Header({ onMenuToggle }) {
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="header">
      <button className="header__menu-btn" onClick={onMenuToggle} aria-label="Toggle menu">
        ☰
      </button>
      <h1 className="header__title">Benchmark Dashboard</h1>
      <div className="header__actions">
        <button className="header__theme-btn" onClick={toggleTheme} aria-label="Toggle theme">
          {theme === 'dark' ? '☀️' : '🌙'}
        </button>
      </div>
    </header>
  );
}