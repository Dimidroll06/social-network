import { useState, type SyntheticEvent, type ReactElement } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { getErrorMessage } from '../api/errors';
import { useAuth } from '../auth/use-auth';
import { ErrorBanner } from '../components/ErrorBanner';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { useI18n } from '../i18n/use-i18n';

function getRedirectPath(state: unknown): string {
  if (typeof state === 'object' && state !== null && 'from' in state) {
    const from = (state as { from?: unknown }).from;

    if (typeof from === 'string' && from.startsWith('/')) {
      return from;
    }
  }

  return '/';
}

export function LoginPage(): ReactElement {
  const { login } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();

    if (isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      await login({ email: email.trim(), password });
      await navigate(getRedirectPath(location.state), { replace: true });
    } catch (caught) {
      setError(getErrorMessage(caught));
      setIsSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-lang">
        <LanguageSwitcher />
      </div>
      <div className="auth-card">
        <div className="auth-brand">
          <span className="brand-mark" aria-hidden="true">
            IHC
          </span>
          <h1>{t('auth.loginTitle')}</h1>
          <p className="muted">{t('auth.loginSubtitle')}</p>
        </div>

        {error !== null && (
          <ErrorBanner
            message={error}
            onDismiss={() => {
              setError(null);
            }}
          />
        )}

        <form
          className="form"
          onSubmit={(event) => {
            void handleSubmit(event);
          }}
        >
          <div className="field">
            <label htmlFor="login-email">{t('auth.email')}</label>
            <input
              autoComplete="email"
              id="login-email"
              required
              type="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
              }}
            />
          </div>

          <div className="field">
            <label htmlFor="login-password">{t('auth.password')}</label>
            <input
              autoComplete="current-password"
              id="login-password"
              required
              type="password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
              }}
            />
          </div>

          <button className="button button-block" disabled={isSubmitting} type="submit">
            {isSubmitting ? t('auth.signingIn') : t('auth.signIn')}
          </button>
        </form>

        <p className="auth-footer">
          {t('auth.noAccount')} <Link to="/register">{t('auth.registerLink')}</Link>
        </p>
      </div>
    </div>
  );
}
