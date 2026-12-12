import type { ReactElement } from 'react';

interface LoadingProps {
  label?: string;
}

export function Loading({ label = 'Загрузка…' }: LoadingProps): ReactElement {
  return (
    <div className="loading" role="status">
      <span className="spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
