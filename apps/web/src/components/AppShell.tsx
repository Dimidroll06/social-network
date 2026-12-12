import { useState, type ReactElement } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { PERMISSIONS } from '@social-network/contracts';
import { ErrorBanner } from './ErrorBanner';
import { useAuth } from '../auth/use-auth';
import { getErrorMessage } from '../api/errors';
import { initials } from '../lib/format';

export function AppShell(): ReactElement {
  const { identity, logout, user } = useAuth();
  const navigate = useNavigate();
  const [isLoggingOut, setIsLoggingOut] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const canManageAdmin = identity?.permissions.includes(PERMISSIONS.AdminManage) === true;

  async function handleLogout(): Promise<void> {
    if (isLoggingOut) {
      return;
    }

    setIsLoggingOut(true);
    setError(null);

    try {
      await logout();
      await navigate('/login', { replace: true });
    } catch (caught) {
      setError(getErrorMessage(caught));
      setIsLoggingOut(false);
    }
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-inner">
          <Link className="brand" to="/">
            <span className="brand-mark" aria-hidden="true">
              С
            </span>
            <span>Социальная сеть</span>
          </Link>

          <nav className="main-nav" aria-label="Основная навигация">
            <NavLink end to="/">
              Лента
            </NavLink>
            <NavLink to="/search">Поиск</NavLink>
            {user !== null && <NavLink to={`/profile/${user.username}`}>Профиль</NavLink>}
            <NavLink to="/settings">Настройки</NavLink>
            {canManageAdmin && <NavLink to="/admin">Админ</NavLink>}
          </nav>

          <div className="header-user">
            {user !== null && (
              <Link className="header-user-link" to={`/profile/${user.username}`}>
                <span className="avatar avatar-sm" aria-hidden="true">
                  {initials(null, user.username)}
                </span>
                <span className="header-username">@{user.username}</span>
              </Link>
            )}
            <button
              className="button button-secondary button-sm"
              disabled={isLoggingOut}
              onClick={() => {
                void handleLogout();
              }}
              type="button"
            >
              {isLoggingOut ? 'Выходим…' : 'Выйти'}
            </button>
          </div>
        </div>
        {error !== null && (
          <div className="header-error">
            <ErrorBanner
              message={error}
              onDismiss={() => {
                setError(null);
              }}
            />
          </div>
        )}
      </header>

      <main className="page">
        <Outlet />
      </main>
    </div>
  );
}
