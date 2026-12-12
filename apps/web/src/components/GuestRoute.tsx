import type { ReactElement } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { Loading } from './Loading';
import { useAuth } from '../auth/use-auth';
import { useI18n } from '../i18n/use-i18n';

export function GuestRoute(): ReactElement {
  const { session, isLoading } = useAuth();
  const { t } = useI18n();

  if (isLoading) {
    return (
      <div className="full-page-center">
        <Loading label={t('auth.restoringSession')} />
      </div>
    );
  }

  if (session !== null) {
    return <Navigate replace to="/" />;
  }

  return <Outlet />;
}
