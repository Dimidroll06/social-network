import type { ReactElement } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Loading } from './Loading';
import { useAuth } from '../auth/use-auth';

export function ProtectedRoute(): ReactElement {
  const { session, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="full-page-center">
        <Loading label="Восстанавливаем сессию…" />
      </div>
    );
  }

  if (session === null) {
    return (
      <Navigate replace state={{ from: `${location.pathname}${location.search}` }} to="/login" />
    );
  }

  return <Outlet />;
}
