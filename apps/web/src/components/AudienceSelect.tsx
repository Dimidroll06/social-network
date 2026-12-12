import type { ReactElement } from 'react';
import type { Audience } from '@social-network/contracts';
import { useI18n } from '../i18n/use-i18n';

interface AudienceSelectProps {
  id: string;
  label: string;
  onChange: (value: Audience) => void;
  value: Audience;
}

function isAudience(value: string): value is Audience {
  return value === 'everyone' || value === 'friends' || value === 'nobody';
}

export function AudienceSelect({ id, label, onChange, value }: AudienceSelectProps): ReactElement {
  const { t } = useI18n();

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        value={value}
        onChange={(event) => {
          const next = event.target.value;

          if (isAudience(next)) {
            onChange(next);
          }
        }}
      >
        <option value="everyone">{t('audience.everyone')}</option>
        <option value="friends">{t('audience.friends')}</option>
        <option value="nobody">{t('audience.nobody')}</option>
      </select>
    </div>
  );
}
