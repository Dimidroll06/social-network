import { useEffect, useState, type ReactElement } from 'react';
import type { PermissionRecord, RoleRecord } from '@social-network/contracts';
import { createRole, deleteRole, listPermissions, listRoles, updateRole } from '../../api/client';
import { getErrorMessage } from '../../api/errors';
import { ErrorBanner } from '../ErrorBanner';
import { Loading } from '../Loading';
import { RoleForm } from './RoleForm';
import type { RoleFormValues } from './role-form-types';
import { formatDateTime } from '../../lib/format';

type EditorState = { kind: 'create' } | { kind: 'edit'; role: RoleRecord } | null;

export function RolesPanel(): ReactElement {
  const [roles, setRoles] = useState<RoleRecord[]>([]);
  const [permissions, setPermissions] = useState<PermissionRecord[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [editor, setEditor] = useState<EditorState>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function load(): Promise<void> {
    try {
      const [rolesResponse, permissionsResponse] = await Promise.all([
        listRoles(),
        listPermissions(),
      ]);

      setRoles(rolesResponse.items);
      setPermissions(permissionsResponse.items);
      setLoadError(null);
    } catch (caught) {
      setLoadError(getErrorMessage(caught));
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function loadInitial(): Promise<void> {
      try {
        const [rolesResponse, permissionsResponse] = await Promise.all([
          listRoles(),
          listPermissions(),
        ]);

        if (!cancelled) {
          setRoles(rolesResponse.items);
          setPermissions(permissionsResponse.items);
          setLoadError(null);
        }
      } catch (caught) {
        if (!cancelled) {
          setLoadError(getErrorMessage(caught));
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void loadInitial();

    return () => {
      cancelled = true;
    };
  }, []);

  function closeEditor(): void {
    setEditor(null);
    setFormError(null);
  }

  async function handleCreate(values: RoleFormValues): Promise<void> {
    setIsSaving(true);
    setFormError(null);

    try {
      await createRole({
        code: values.code,
        description: values.description.length === 0 ? null : values.description,
        name: values.name,
        permissions: values.permissions,
      });
      closeEditor();
      await load();
    } catch (caught) {
      setFormError(getErrorMessage(caught));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleUpdate(role: RoleRecord, values: RoleFormValues): Promise<void> {
    setIsSaving(true);
    setFormError(null);

    try {
      await updateRole(role.id, {
        description: values.description.length === 0 ? null : values.description,
        name: values.name,
        permissions: values.permissions,
      });
      closeEditor();
      await load();
    } catch (caught) {
      setFormError(getErrorMessage(caught));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete(role: RoleRecord): Promise<void> {
    if (role.isSystem) {
      setActionError('Системную роль удалить нельзя.');

      return;
    }

    if (deletingId !== null) {
      return;
    }

    if (!window.confirm(`Удалить роль «${role.name}»?`)) {
      return;
    }

    setDeletingId(role.id);
    setActionError(null);

    try {
      await deleteRole(role.id);
      await load();
    } catch (caught) {
      setActionError(getErrorMessage(caught));
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className="card stack">
      <div className="section-heading">
        <h2>Роли</h2>
        {editor === null && (
          <button
            className="button button-sm"
            onClick={() => {
              setFormError(null);
              setEditor({ kind: 'create' });
            }}
            type="button"
          >
            Новая роль
          </button>
        )}
      </div>

      {loadError !== null && (
        <ErrorBanner
          message={loadError}
          onDismiss={() => {
            setLoadError(null);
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

      {editor !== null && editor.kind === 'create' && (
        <RoleForm
          codeLocked={false}
          error={formError}
          initial={{ code: '', description: '', name: '', permissions: [] }}
          isSaving={isSaving}
          permissions={permissions}
          submitLabel="Создать роль"
          onCancel={closeEditor}
          onSubmit={handleCreate}
        />
      )}

      {editor !== null && editor.kind === 'edit' && (
        <RoleForm
          codeLocked
          error={formError}
          initial={{
            code: editor.role.code,
            description: editor.role.description ?? '',
            name: editor.role.name,
            permissions: editor.role.permissions,
          }}
          isSaving={isSaving}
          key={editor.role.id}
          permissions={permissions}
          submitLabel="Сохранить роль"
          onCancel={closeEditor}
          onSubmit={(values) => handleUpdate(editor.role, values)}
        />
      )}

      {isLoading ? (
        <Loading label="Загружаем роли…" />
      ) : roles.length === 0 ? (
        <p className="muted">Ролей пока нет.</p>
      ) : (
        <div className="role-list">
          {roles.map((role) => (
            <article className="role-card" key={role.id}>
              <div className="role-card-header">
                <div>
                  <h3>
                    {role.name}{' '}
                    {role.isSystem && <span className="chip chip-muted">Системная</span>}
                  </h3>
                  <p className="muted">
                    <code>{role.code}</code> · обновлена {formatDateTime(role.updatedAt)}
                  </p>
                </div>
                <div className="inline-actions">
                  <button
                    className="button button-secondary button-sm"
                    onClick={() => {
                      setFormError(null);
                      setEditor({ kind: 'edit', role });
                    }}
                    type="button"
                  >
                    Изменить
                  </button>
                  <button
                    className="button button-ghost button-sm button-danger"
                    disabled={role.isSystem || deletingId === role.id}
                    onClick={() => {
                      void handleDelete(role);
                    }}
                    type="button"
                  >
                    {deletingId === role.id ? 'Удаляем…' : 'Удалить'}
                  </button>
                </div>
              </div>

              {role.description !== null && <p>{role.description}</p>}

              <div className="chip-list">
                {role.permissions.length === 0 ? (
                  <span className="muted">Нет прав</span>
                ) : (
                  role.permissions.map((permission) => (
                    <span className="chip" key={permission}>
                      {permission}
                    </span>
                  ))
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
