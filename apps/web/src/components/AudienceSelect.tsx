import type { ReactElement } from 'react';
import type { Audience } from '@social-network/contracts';

const AUDIENCE_LABELS: Record<Audience, string> = {
  everyone: 'Всем',
  friends: 'Друзьям',
  nobody: 'Никому',
};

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
        <option value="everyone">{AUDIENCE_LABELS.everyone}</option>
        <option value="friends">{AUDIENCE_LABELS.friends}</option>
        <option value="nobody">{AUDIENCE_LABELS.nobody}</option>
      </select>
    </div>
  );
}
