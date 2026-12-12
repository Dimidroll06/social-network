import type { ReactElement } from 'react';
import { useI18n } from '../i18n/use-i18n';

interface LoadingProps {
  label?: string;
}

export function Loading({ label }: LoadingProps): ReactElement {
  const { t } = useI18n();

  return (
    <div className="loading" role="status">
      <span className="spinner" aria-hidden="true" />
      <span>{label ?? t('common.loading')}</span>
    </div>
  );
}
