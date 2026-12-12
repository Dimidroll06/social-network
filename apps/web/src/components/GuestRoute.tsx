import type { ReactElement } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { Loading } from './Loading';
import { useAuth } from '../auth/use-auth';

export function GuestRoute(): ReactElement {
  const { session, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="full-page-center">
        <Loading label="Восстанавливаем сессию…" />
      </div>
    );
  }

  if (session !== null) {
    return <Navigate replace to="/" />;
  }

  return <Outlet />;
}
