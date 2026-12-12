import type { ReactElement } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/use-i18n';

export function NotFoundPage(): ReactElement {
  const { t } = useI18n();

  return (
    <div className="full-page-center">
      <div className="state-card">
        <span className="state-badge">404</span>
        <h1>{t('notFound.title')}</h1>
        <p>{t('notFound.text')}</p>
        <div className="state-card-actions">
          <Link className="button" to="/">
            {t('notFound.home')}
          </Link>
        </div>
      </div>
    </div>
  );
}
