import type { ReactElement } from 'react';
import { PERMISSIONS } from '@social-network/contracts';
import { useAuth } from '../auth/use-auth';
import { useI18n } from '../i18n/use-i18n';
import { AuditPanel } from '../components/admin/AuditPanel';
import { RolesPanel } from '../components/admin/RolesPanel';
import { UserRolesPanel } from '../components/admin/UserRolesPanel';
import { Loading } from '../components/Loading';
import { ForbiddenState } from '../components/StateCard';

export function AdminPage(): ReactElement {
  const { session, isLoading } = useAuth();
  const { t } = useI18n();

  if (isLoading) {
    return <Loading />;
  }

  if (session === null) {
    return <Loading />;
  }

  const canManage = session.permissions.includes(PERMISSIONS.AdminManage);

  if (!canManage) {
    return <ForbiddenState text={t('admin.forbiddenText')} title={t('admin.forbiddenTitle')} />;
  }

  return (
    <div className="page">
      <header className="timeline-header">
        <h1>{t('admin.title')}</h1>
      </header>

      <RolesPanel />
      <UserRolesPanel />
      <AuditPanel />
    </div>
  );
}
