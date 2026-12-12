import type { ReactElement } from 'react';
import { PERMISSIONS } from '@social-network/contracts';
import { useAuth } from '../auth/use-auth';
import { AuditPanel } from '../components/admin/AuditPanel';
import { RolesPanel } from '../components/admin/RolesPanel';
import { UserRolesPanel } from '../components/admin/UserRolesPanel';
import { Loading } from '../components/Loading';
import { ForbiddenState } from '../components/StateCard';

export function AdminPage(): ReactElement {
  const { session, isLoading } = useAuth();

  if (isLoading) {
    return <Loading />;
  }

  if (session === null) {
    return <Loading />;
  }

  const canManage = session.permissions.includes(PERMISSIONS.AdminManage);

  if (!canManage) {
    return (
      <ForbiddenState
        text="Для управления ролями и просмотра аудита нужно право admin:manage."
        title="Доступ запрещён"
      />
    );
  }

  return (
    <div className="page">
      <header className="timeline-header">
        <h1>Администрирование</h1>
      </header>

      <RolesPanel />
      <UserRolesPanel />
      <AuditPanel />
    </div>
  );
}
