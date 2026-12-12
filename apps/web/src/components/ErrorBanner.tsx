import type { ReactElement } from 'react';

interface ErrorBannerProps {
  message: string;
  onDismiss?: () => void;
}

export function ErrorBanner({ message, onDismiss }: ErrorBannerProps): ReactElement {
  return (
    <div className="error-banner" role="alert">
      <span>{message}</span>
      {onDismiss !== undefined && (
        <button type="button" className="button button-ghost button-sm" onClick={onDismiss}>
          Скрыть
        </button>
      )}
    </div>
  );
}
