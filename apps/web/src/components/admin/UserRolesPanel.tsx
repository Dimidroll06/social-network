import { useEffect, useState, type SyntheticEvent, type ReactElement } from 'react';
import type { RoleCode, RoleRecord } from '@social-network/contracts';
import { getUserRoles, listRoles, setUserRoles } from '../../api/client';
import { getErrorMessage } from '../../api/errors';
import { ErrorBanner } from '../ErrorBanner';
import { Loading } from '../Loading';
import { useI18n } from '../../i18n/use-i18n';

export function UserRolesPanel(): ReactElement {
  const { t } = useI18n();
  const [roles, setRoles] = useState<RoleRecord[]>([]);
  const [isLoadingRoles, setIsLoadingRoles] = useState<boolean>(true);
  const [rolesError, setRolesError] = useState<string | null>(null);
  const [userId, setUserId] = useState<string>('');
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);
  const [selected, setSelected] = useState<RoleCode[]>([]);
  const [isLoadingUser, setIsLoadingUser] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadRoles(): Promise<void> {
      try {
        const response = await listRoles();

        if (!cancelled) {
          setRoles(response.items);
          setRolesError(null);
        }
      } catch (caught) {
        if (!cancelled) {
          setRolesError(getErrorMessage(caught));
        }
      } finally {
        if (!cancelled) {
          setIsLoadingRoles(false);
        }
      }
    }

    void loadRoles();

    return () => {
      cancelled = true;
    };
  }, []);

  async function handleLoad(event: SyntheticEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();

    const id = userId.trim();

    if (id.length === 0 || isLoadingUser) {
      return;
    }

    setIsLoadingUser(true);
    setActionError(null);
    setNotice(null);
    setLoadedUserId(null);

    try {
      const response = await getUserRoles(id);

      setLoadedUserId(id);
      setSelected(response.roles);
    } catch (caught) {
      setActionError(getErrorMessage(caught));
    } finally {
      setIsLoadingUser(false);
    }
  }

  function toggleRole(code: RoleCode): void {
    setSelected((current) =>
      current.includes(code) ? current.filter((item) => item !== code) : [...current, code],
    );
  }

  async function handleSave(): Promise<void> {
    if (loadedUserId === null || isSaving) {
      return;
    }

    setIsSaving(true);
    setActionError(null);
    setNotice(null);

    try {
      await setUserRoles(loadedUserId, selected);
      setNotice(t('admin.rolesSaved'));
    } catch (caught) {
      setActionError(getErrorMessage(caught));
    } finally {
      setIsSaving(false);
    }
  }

  const knownCodes = new Set(roles.map((role) => role.code));
  const codes = [
    ...roles.map((role) => role.code),
    ...selected.filter((code) => !knownCodes.has(code)),
  ];

  return (
    <section className="card stack">
      <div className="section-heading">
        <h2>{t('admin.userRoles')}</h2>
      </div>

      <form
        className="search-form"
        onSubmit={(event) => {
          void handleLoad(event);
        }}
      >
        <label className="sr-only" htmlFor="admin-user-id">
          {t('admin.userIdLabel')}
        </label>
        <input
          id="admin-user-id"
          placeholder={t('admin.userIdPlaceholder')}
          value={userId}
          onChange={(event) => {
            setUserId(event.target.value);
          }}
        />
        <button className="button" disabled={isLoadingUser} type="submit">
          {isLoadingUser ? t('common.loadingMore') : t('admin.load')}
        </button>
      </form>

      {rolesError !== null && (
        <ErrorBanner
          message={rolesError}
          onDismiss={() => {
            setRolesError(null);
          }}
        />
      )}
      {actionError !== null && (
        <ErrorBanner
          message={actionError}
          onDismiss={() => {
            setActionError(null);
          }}
        />
      )}
      {notice !== null && <p className="notice">{notice}</p>}

      {isLoadingRoles ? (
        <Loading label={t('admin.loadingRoles')} />
      ) : loadedUserId === null ? (
        <p className="muted">{t('admin.userRolesHint')}</p>
      ) : (
        <>
          <p className="muted">{t('admin.userLabel', { id: loadedUserId })}</p>
          <div className="permission-grid">
            {codes.map((code) => {
              const role = roles.find((item) => item.code === code);

              return (
                <label className="checkbox-row" key={code}>
                  <input
                    checked={selected.includes(code)}
                    type="checkbox"
                    onChange={() => {
                      toggleRole(code);
                    }}
                  />
                  <span>
                    <strong>{role === undefined ? code : role.name}</strong>
                    <span className="field-hint">{code}</span>
                  </span>
                </label>
              );
            })}
          </div>
          <button
            className="button"
            disabled={isSaving}
            onClick={() => {
              void handleSave();
            }}
            type="button"
          >
            {isSaving ? t('common.saving') : t('admin.saveRoles')}
          </button>
        </>
      )}
    </section>
  );
}
