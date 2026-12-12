import { useEffect, useState, type ReactElement } from 'react';
import type { PostView } from '@social-network/contracts';
import { getFeed } from '../api/client';
import { getErrorMessage } from '../api/errors';
import { useAuth } from '../auth/use-auth';
import { useI18n } from '../i18n/use-i18n';
import { Composer } from '../components/Composer';
import { ErrorBanner } from '../components/ErrorBanner';
import { Loading } from '../components/Loading';
import { PostCard } from '../components/PostCard';
import { EmptyState } from '../components/StateCard';

export function FeedPage(): ReactElement {
  const { user } = useAuth();
  const { t } = useI18n();
  const [posts, setPosts] = useState<PostView[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  async function loadFirstPage(): Promise<void> {
    try {
      const page = await getFeed({ limit: 20 });

      setPosts(page.items);
      setNextCursor(page.nextCursor);
      setError(null);
    } catch (caught) {
      setError(getErrorMessage(caught));
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function load(): Promise<void> {
      try {
        const page = await getFeed({ limit: 20 });

        if (!cancelled) {
          setPosts(page.items);
          setNextCursor(page.nextCursor);
          setError(null);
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

    void load();

    return () => {
      cancelled = true;
    };
  }, []);

  function handleRetry(): void {
    setIsLoading(true);
    setError(null);
    void loadFirstPage();
  }

  async function handleLoadMore(): Promise<void> {
    if (nextCursor === null || isLoadingMore) {
      return;
    }

    setIsLoadingMore(true);
    setError(null);

    try {
      const page = await getFeed({ cursor: nextCursor, limit: 20 });

      setPosts((current) => [...current, ...page.items]);
      setNextCursor(page.nextCursor);
    } catch (caught) {
      setError(getErrorMessage(caught));
    } finally {
      setIsLoadingMore(false);
    }
  }

  function handleUpdated(updated: PostView): void {
    setPosts((current) => current.map((post) => (post.id === updated.id ? updated : post)));
  }

  function handleDeleted(postId: string): void {
    setPosts((current) => current.filter((post) => post.id !== postId));
  }

  if (user === null) {
    return <Loading />;
  }

  return (
    <div className="page">
      <header className="timeline-header">
        <h1>{t('feed.title')}</h1>
      </header>

      <Composer onCreated={loadFirstPage} />

      {error !== null && posts.length > 0 && (
        <ErrorBanner
          message={error}
          onDismiss={() => {
            setError(null);
          }}
        />
      )}

      {isLoading ? (
        <Loading label={t('feed.loading')} />
      ) : posts.length === 0 && error !== null ? (
        <EmptyState
          text={error}
          title={t('feed.loadError')}
          action={
            <button className="button button-secondary" onClick={handleRetry} type="button">
              {t('common.retry')}
            </button>
          }
        />
      ) : posts.length === 0 ? (
        <EmptyState text={t('feed.emptyText')} title={t('feed.emptyTitle')} />
      ) : (
        <div className="post-list">
          {posts.map((post) => (
            <PostCard
              currentUserId={user.id}
              key={post.id}
              post={post}
              onDeleted={handleDeleted}
              onUpdated={handleUpdated}
            />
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
    </div>
  );
}
