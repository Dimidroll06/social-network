import type { ReactElement, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/use-i18n';

interface EmptyStateProps {
  action?: ReactNode;
  text: string;
  title: string;
}

export function EmptyState({ action, text, title }: EmptyStateProps): ReactElement {
  return (
    <div className="state-card">
      <h2>{title}</h2>
      <p>{text}</p>
      {action !== undefined && <div className="state-card-actions">{action}</div>}
    </div>
  );
}

interface ForbiddenStateProps {
  text: string;
  title: string;
}

export function ForbiddenState({ text, title }: ForbiddenStateProps): ReactElement {
  const { t } = useI18n();

  return (
    <div className="state-card">
      <span className="state-badge">403</span>
      <h1>{title}</h1>
      <p>{text}</p>
      <div className="state-card-actions">
        <Link className="button button-secondary" to="/">
          {t('common.backToFeed')}
        </Link>
      </div>
    </div>
  );
}
