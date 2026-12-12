import { useCallback, useEffect, useState, type ReactElement } from 'react';
import type { UserSummary } from '@social-network/contracts';
import { listFollowers, listFollowing } from '../api/client';
import { getErrorMessage } from '../api/errors';
import { ErrorBanner } from './ErrorBanner';
import { Loading } from './Loading';
import { useI18n } from '../i18n/use-i18n';
import { UserCard } from './UserCard';

type FollowTab = 'followers' | 'following';

interface FollowListsProps {
  followersCount: number;
  followingCount: number;
  username: string;
}

export function FollowLists({
  followersCount,
  followingCount,
  username,
}: FollowListsProps): ReactElement {
  const { t } = useI18n();
  const [tab, setTab] = useState<FollowTab>('followers');
  const [items, setItems] = useState<UserSummary[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (
      target: FollowTab,
      cursor?: string,
    ): Promise<{ items: UserSummary[]; nextCursor: string | null }> => {
      const page =
        target === 'followers'
          ? await listFollowers(username, { cursor, limit: 20 })
          : await listFollowing(username, { cursor, limit: 20 });

      return { items: page.items, nextCursor: page.nextCursor };
    },
    [username],
  );

  useEffect(() => {
    let cancelled = false;

    async function run(): Promise<void> {
      try {
        const page = await load(tab);

        if (!cancelled) {
          setItems(page.items);
          setNextCursor(page.nextCursor);
        }
      } catch (caught) {
        if (!cancelled) {
          setError(getErrorMessage(caught));
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void run();

    return () => {
      cancelled = true;
    };
  }, [load, tab]);

  function handleTabChange(next: FollowTab): void {
    if (next === tab) {
      return;
    }

    setTab(next);
    setItems([]);
    setNextCursor(null);
    setError(null);
    setIsLoading(true);
  }

  async function handleLoadMore(): Promise<void> {
    if (nextCursor === null || isLoadingMore) {
      return;
    }

    setIsLoadingMore(true);
    setError(null);

    try {
      const page = await load(tab, nextCursor);

      setItems((current) => [...current, ...page.items]);
      setNextCursor(page.nextCursor);
    } catch (caught) {
      setError(getErrorMessage(caught));
    } finally {
      setIsLoadingMore(false);
    }
  }

  function handleChanged(updated: UserSummary): void {
    setItems((current) => current.map((item) => (item.id === updated.id ? updated : item)));
  }

  return (
    <section className="follow-lists">
      <div className="tabs" role="tablist" aria-label={t('follows.aria')}>
        <button
          aria-selected={tab === 'followers'}
          className={tab === 'followers' ? 'tab is-active' : 'tab'}
          onClick={() => {
            handleTabChange('followers');
          }}
          role="tab"
          type="button"
        >
          {t('follows.tabFollowers')} <span className="tab-count">{String(followersCount)}</span>
        </button>
        <button
          aria-selected={tab === 'following'}
          className={tab === 'following' ? 'tab is-active' : 'tab'}
          onClick={() => {
            handleTabChange('following');
          }}
          role="tab"
          type="button"
        >
          {t('follows.tabFollowing')} <span className="tab-count">{String(followingCount)}</span>
        </button>
      </div>

      {error !== null && (
        <ErrorBanner
          message={error}
          onDismiss={() => {
            setError(null);
          }}
        />
      )}

      {isLoading ? (
        <Loading label={t('follows.loading')} />
      ) : items.length === 0 ? (
        <p className="muted">{t('follows.empty')}</p>
      ) : (
        <div className="user-list">
          {items.map((item) => (
            <UserCard key={item.id} user={item} onChanged={handleChanged} />
          ))}
        </div>
      )}

      {nextCursor !== null && !isLoading && (
        <div className="load-more">
          <button
            className="button button-secondary"
            disabled={isLoadingMore}
            onClick={() => {
              void handleLoadMore();
            }}
            type="button"
          >
            {isLoadingMore ? t('common.loadingMore') : t('common.loadMore')}
          </button>
        </div>
      )}
    </section>
  );
}
