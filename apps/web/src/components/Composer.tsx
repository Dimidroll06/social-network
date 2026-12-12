import { useState, type SyntheticEvent, type ReactElement } from 'react';
import { createPost } from '../api/client';
import { getErrorMessage } from '../api/errors';
import { useAuth } from '../auth/use-auth';
import { useI18n } from '../i18n/use-i18n';
import { initials } from '../lib/format';
import { ErrorBanner } from './ErrorBanner';

const MAX_POST_LENGTH = 500;

interface ComposerProps {
  onCreated: () => Promise<void>;
}

export function Composer({ onCreated }: ComposerProps): ReactElement {
  const { user } = useAuth();
  const { t } = useI18n();
  const [text, setText] = useState<string>('');
  const [isSending, setIsSending] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const trimmed = text.trim();
  const isTooLong = text.length > MAX_POST_LENGTH;
  const isDisabled = trimmed.length === 0 || isSending || isTooLong;

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();

    if (isDisabled) {
      return;
    }

    setIsSending(true);
    setError(null);

    try {
      await createPost(trimmed);
      setText('');
      await onCreated();
    } catch (caught) {
      setError(getErrorMessage(caught));
    } finally {
      setIsSending(false);
    }
  }

  return (
    <form
      className="composer"
      onSubmit={(event) => {
        void handleSubmit(event);
      }}
    >
      <span className="avatar" aria-hidden="true">
        {initials(null, user?.username ?? '')}
      </span>

      <div className="composer-body">
        <label className="sr-only" htmlFor="composer-text">
          {t('composer.newPost')}
        </label>
        <textarea
          id="composer-text"
          className="composer-input"
          maxLength={MAX_POST_LENGTH}
          placeholder={t('composer.placeholder')}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
          }}
        />

        {error !== null && (
          <ErrorBanner
            message={error}
            onDismiss={() => {
              setError(null);
            }}
          />
        )}

        <div className="composer-footer">
          <span className={isTooLong ? 'counter counter-danger' : 'counter'}>
            {String(text.length)} / {String(MAX_POST_LENGTH)}
          </span>
          <button className="button" disabled={isDisabled} type="submit">
            {isSending ? t('composer.publishing') : t('composer.publish')}
          </button>
        </div>
      </div>
    </form>
  );
}
