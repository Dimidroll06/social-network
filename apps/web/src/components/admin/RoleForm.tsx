import { useState, type SyntheticEvent, type ReactElement } from 'react';
import type { PermissionRecord } from '@social-network/contracts';
import { ErrorBanner } from '../ErrorBanner';
import type { RoleFormValues } from './role-form-types';

interface RoleFormProps {
  codeLocked: boolean;
  error: string | null;
  initial: RoleFormValues;
  isSaving: boolean;
  permissions: PermissionRecord[];
  submitLabel: string;
  onCancel: () => void;
  onSubmit: (values: RoleFormValues) => Promise<void>;
}

export function RoleForm({
  codeLocked,
  error,
  initial,
  isSaving,
  permissions,
  submitLabel,
  onCancel,
  onSubmit,
}: RoleFormProps): ReactElement {
  const [name, setName] = useState<string>(initial.name);
  const [code, setCode] = useState<string>(initial.code);
  const [description, setDescription] = useState<string>(initial.description);
  const [selected, setSelected] = useState<string[]>(initial.permissions);

  const canSubmit = name.trim().length > 0 && (codeLocked || code.trim().length > 0) && !isSaving;

  function togglePermission(permission: string): void {
    setSelected((current) =>
      current.includes(permission)
        ? current.filter((item) => item !== permission)
        : [...current, permission],
    );
  }

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();

    if (!canSubmit) {
      return;
    }

    await onSubmit({
      code: code.trim(),
      description: description.trim(),
      name: name.trim(),
      permissions: selected,
    });
  }

  return (
    <form
      className="form role-form"
      onSubmit={(event) => {
        void handleSubmit(event);
      }}
    >
      <div className="field-row">
        <div className="field">
          <label htmlFor="role-name">Название</label>
          <input
            id="role-name"
            maxLength={80}
            required
            value={name}
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
        </div>
        <div className="field">
          <label htmlFor="role-code">Код</label>
          <input
            disabled={codeLocked}
            id="role-code"
            maxLength={64}
            required
            value={code}
            onChange={(event) => {
              setCode(event.target.value);
            }}
          />
        </div>
      </div>

      <div className="field">
        <label htmlFor="role-description">Описание</label>
        <textarea
          id="role-description"
          maxLength={200}
          rows={2}
          value={description}
          onChange={(event) => {
            setDescription(event.target.value);
          }}
        />
      </div>

      <fieldset className="permission-fieldset">
        <legend>Права</legend>
        <div className="permission-grid">
          {permissions.map((permission) => (
            <label className="checkbox-row" key={permission.id}>
              <input
                checked={selected.includes(permission.code)}
                type="checkbox"
                onChange={() => {
                  togglePermission(permission.code);
                }}
              />
              <span>
                <code>{permission.code}</code>
                {permission.description !== null && (
                  <span className="field-hint">{permission.description}</span>
                )}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {error !== null && <ErrorBanner message={error} />}

      <div className="inline-actions">
        <button className="button" disabled={!canSubmit} type="submit">
          {isSaving ? 'Сохраняем…' : submitLabel}
        </button>
        <button
          className="button button-secondary"
          disabled={isSaving}
          onClick={onCancel}
          type="button"
        >
          Отмена
        </button>
      </div>
    </form>
  );
}
