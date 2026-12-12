import { useEffect, useState, type ReactElement } from 'react';
import type { PostView } from '@social-network/contracts';
import { getFeed } from '../api/client';
import { getErrorMessage } from '../api/errors';
import { useAuth } from '../auth/use-auth';
import { Composer } from '../components/Composer';
import { ErrorBanner } from '../components/ErrorBanner';
import { Loading } from '../components/Loading';
import { PostCard } from '../components/PostCard';
import { EmptyState } from '../components/StateCard';

export function FeedPage(): ReactElement {
  const { user } = useAuth();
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
    <div className="stack">
      <div className="page-heading">
        <div>
          <h1>Лента</h1>
          <p className="muted">Посты вас и тех, на кого вы подписаны.</p>
        </div>
      </div>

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
        <Loading label="Загружаем ленту…" />
      ) : posts.length === 0 && error !== null ? (
        <EmptyState
          text={error}
          title="Не удалось загрузить ленту"
          action={
            <button className="button button-secondary" onClick={handleRetry} type="button">
              Повторить
            </button>
          }
        />
      ) : posts.length === 0 ? (
        <EmptyState
          text="Опубликуйте первый пост или подпишитесь на кого-нибудь в поиске."
          title="В ленте пока пусто"
        />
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
        <button
          className="button button-secondary"
          disabled={isLoadingMore}
          onClick={() => {
            void handleLoadMore();
          }}
          type="button"
        >
          {isLoadingMore ? 'Загружаем…' : 'Показать ещё'}
        </button>
      )}
    </div>
  );
}
