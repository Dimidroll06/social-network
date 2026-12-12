import { useState, type SyntheticEvent, type ReactElement } from 'react';
import type { UserSummary } from '@social-network/contracts';
import { searchUsers } from '../api/client';
import { getErrorMessage } from '../api/errors';
import { ErrorBanner } from '../components/ErrorBanner';
import { Loading } from '../components/Loading';
import { EmptyState } from '../components/StateCard';
import { UserCard } from '../components/UserCard';
import { useI18n } from '../i18n/use-i18n';

export function SearchPage(): ReactElement {
  const { t } = useI18n();
  const [query, setQuery] = useState<string>('');
  const [submittedQuery, setSubmittedQuery] = useState<string>('');
  const [users, setUsers] = useState<UserSummary[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState<boolean>(false);

  async function runSearch(value: string, cursor?: string): Promise<void> {
    if (cursor === undefined) {
      setIsLoading(true);
      setHasSearched(true);
    } else {
      setIsLoadingMore(true);
    }

    setError(null);

    try {
      const page = await searchUsers({ cursor, limit: 20, q: value });

      setUsers((current) => (cursor === undefined ? page.items : [...current, ...page.items]));
      setNextCursor(page.nextCursor);
    } catch (caught) {
      setError(getErrorMessage(caught));
    } finally {
      setIsLoading(false);
      setIsLoadingMore(false);
    }
  }

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();

    const value = query.trim();

    if (value.length === 0 || isLoading) {
      return;
    }

    setSubmittedQuery(value);
    await runSearch(value);
  }

  function handleChanged(updated: UserSummary): void {
    setUsers((current) => current.map((user) => (user.id === updated.id ? updated : user)));
  }

  function handleRetry(): void {
    if (submittedQuery.length > 0) {
      void runSearch(submittedQuery);
    }
  }

  return (
    <div className="page">
      <header className="timeline-header">
        <h1>{t('search.title')}</h1>
      </header>

      <form
        className="search-form"
        onSubmit={(event) => {
          void handleSubmit(event);
        }}
      >
        <label className="sr-only" htmlFor="search-query">
          {t('search.queryLabel')}
        </label>
        <input
          id="search-query"
          maxLength={64}
          placeholder={t('search.placeholder')}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
          }}
        />
        <button className="button" disabled={query.trim().length === 0 || isLoading} type="submit">
          {isLoading ? t('search.searching') : t('search.button')}
        </button>
      </form>

      {error !== null && users.length > 0 && (
        <ErrorBanner
          message={error}
          onDismiss={() => {
            setError(null);
          }}
        />
      )}

      {isLoading ? (
        <Loading label={t('search.loading')} />
      ) : hasSearched && users.length === 0 && error !== null ? (
        <EmptyState
          text={error}
          title={t('search.errorTitle')}
          action={
            <button className="button button-secondary" onClick={handleRetry} type="button">
              {t('common.retry')}
            </button>
          }
        />
      ) : hasSearched && users.length === 0 ? (
        <EmptyState
          text={t('search.emptyText', { query: submittedQuery })}
          title={t('search.emptyTitle')}
        />
      ) : (
        <div className="user-list">
          {users.map((user) => (
            <UserCard key={user.id} user={user} onChanged={handleChanged} />
          ))}
        </div>
      )}

      {nextCursor !== null && !isLoading && (
        <div className="load-more">
          <button
            className="button button-secondary"
            disabled={isLoadingMore}
            onClick={() => {
              void runSearch(submittedQuery, nextCursor);
            }}
            type="button"
          >
            {isLoadingMore ? t('common.loadingMore') : t('common.loadMore')}
          </button>
        </div>
      )}
    </div>
  );
}
