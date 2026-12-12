import { useState, type ReactElement, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { PERMISSIONS } from '@social-network/contracts';
import { ErrorBanner } from './ErrorBanner';
import { LanguageSwitcher } from './LanguageSwitcher';
import { useAuth } from '../auth/use-auth';
import { useI18n } from '../i18n/use-i18n';
import { getErrorMessage } from '../api/errors';
import { initials } from '../lib/format';

function HomeIcon(): ReactElement {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5.5 9.5V21h4.5v-6h4v6H18.5V9.5" />
    </svg>
  );
}

function SearchIcon(): ReactElement {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.6-3.6" />
    </svg>
  );
}

function ProfileIcon(): ReactElement {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 21c0-4 3.4-6.5 7.5-6.5s7.5 2.5 7.5 6.5" />
    </svg>
  );
}

function SettingsIcon(): ReactElement {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
      <circle cx="16" cy="7" r="2.2" />
      <circle cx="8" cy="17" r="2.2" />
    </svg>
  );
}

function AdminIcon(): ReactElement {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M12 3 5 6v6c0 5 3 7 7 9 4-2 7-4 7-9V6l-7-3Z" />
      <path d="m9.5 12 1.8 1.8 3.5-3.6" />
    </svg>
  );
}

function LogoutIcon(): ReactElement {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M10 21H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="m16 17 5-5-5-5" />
      <path d="M21 12H9" />
    </svg>
  );
}

interface NavItemProps {
  children: ReactNode;
  end?: boolean;
  icon: ReactNode;
  label: string;
  to: string;
}

function NavItem({ children, end = false, icon, label, to }: NavItemProps): ReactElement {
  return (
    <NavLink className="nav-link" end={end} title={label} to={to}>
      {icon}
      <span className="nav-label">{children}</span>
    </NavLink>
  );
}

export function AppShell(): ReactElement {
  const { identity, logout, user } = useAuth();
  const { t } = useI18n();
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
      <aside className="sidebar">
        <Link aria-label="IHC" className="sidebar-brand" to="/">
          <span className="brand-mark" aria-hidden="true">
            I
          </span>
          <span className="brand-text">IHC</span>
        </Link>

        <nav className="main-nav" aria-label={t('nav.main')}>
          <NavItem end icon={<HomeIcon />} label={t('nav.feed')} to="/">
            {t('nav.feed')}
          </NavItem>
          <NavItem icon={<SearchIcon />} label={t('nav.search')} to="/search">
            {t('nav.search')}
          </NavItem>
          {user !== null && (
            <NavItem
              icon={<ProfileIcon />}
              label={t('nav.profile')}
              to={`/profile/${user.username}`}
            >
              {t('nav.profile')}
            </NavItem>
          )}
          <NavItem icon={<SettingsIcon />} label={t('nav.settings')} to="/settings">
            {t('nav.settings')}
          </NavItem>
          {canManageAdmin && (
            <NavItem icon={<AdminIcon />} label={t('nav.admin')} to="/admin">
              {t('nav.admin')}
            </NavItem>
          )}
        </nav>

        <div className="sidebar-spacer" />

        <div className="sidebar-lang">
          <LanguageSwitcher />
        </div>

        {error !== null && (
          <div className="sidebar-error">
            <ErrorBanner
              message={error}
              onDismiss={() => {
                setError(null);
              }}
            />
          </div>
        )}

        {user !== null && (
          <div className="sidebar-user">
            <Link className="sidebar-user-link" to={`/profile/${user.username}`}>
              <span className="avatar avatar-sm" aria-hidden="true">
                {initials(null, user.username)}
              </span>
              <span className="sidebar-user-text">
                <span className="sidebar-user-name">@{user.username}</span>
                <span className="sidebar-user-handle">{t('nav.myProfile')}</span>
              </span>
            </Link>
            <button
              aria-label={t('nav.logout')}
              className="icon-button"
              disabled={isLoggingOut}
              title={t('nav.logout')}
              onClick={() => {
                void handleLogout();
              }}
              type="button"
            >
              <LogoutIcon />
            </button>
          </div>
        )}
      </aside>

      <main className="timeline">
        <Outlet />
      </main>
    </div>
  );
}
