import { useState, type SyntheticEvent, type ReactElement } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getErrorMessage } from '../api/errors';
import { useAuth } from '../auth/use-auth';
import { ErrorBanner } from '../components/ErrorBanner';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { useI18n } from '../i18n/use-i18n';

export function RegisterPage(): ReactElement {
  const { register } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [email, setEmail] = useState<string>('');
  const [username, setUsername] = useState<string>('');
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
      await register({ email: email.trim(), password, username: username.trim() });
      await navigate('/', { replace: true });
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
          <h1>{t('auth.registerTitle')}</h1>
          <p className="muted">{t('auth.registerSubtitle')}</p>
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
            <label htmlFor="register-email">{t('auth.email')}</label>
            <input
              autoComplete="email"
              id="register-email"
              required
              type="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
              }}
            />
          </div>

          <div className="field">
            <label htmlFor="register-username">{t('auth.username')}</label>
            <input
              autoComplete="username"
              id="register-username"
              maxLength={32}
              minLength={3}
              pattern="[A-Za-z0-9_]{3,32}"
              required
              value={username}
              onChange={(event) => {
                setUsername(event.target.value);
              }}
            />
            <span className="field-hint">{t('auth.usernameHint')}</span>
          </div>

          <div className="field">
            <label htmlFor="register-password">{t('auth.password')}</label>
            <input
              autoComplete="new-password"
              id="register-password"
              minLength={8}
              required
              type="password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
              }}
            />
            <span className="field-hint">{t('auth.passwordHint')}</span>
          </div>

          <button className="button button-block" disabled={isSubmitting} type="submit">
            {isSubmitting ? t('auth.creatingAccount') : t('auth.createAccount')}
          </button>
        </form>

        <p className="auth-footer">
          {t('auth.haveAccount')} <Link to="/login">{t('auth.signInLink')}</Link>
        </p>
      </div>
    </div>
  );
}
