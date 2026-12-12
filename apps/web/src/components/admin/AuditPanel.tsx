import { useEffect, useState, type ReactElement } from 'react';
import type { RoleAuditEntry } from '@social-network/contracts';
import { listAudit } from '../../api/client';
import { getErrorMessage } from '../../api/errors';
import { ErrorBanner } from '../ErrorBanner';
import { Loading } from '../Loading';
import { useI18n } from '../../i18n/use-i18n';

export function AuditPanel(): ReactElement {
  const { formatDateTime, t } = useI18n();
  const [entries, setEntries] = useState<RoleAuditEntry[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  async function loadFirst(): Promise<void> {
    try {
      const page = await listAudit({ limit: 20 });

      setEntries(page.items);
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
        const page = await listAudit({ limit: 20 });

        if (!cancelled) {
          setEntries(page.items);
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

  function handleRefresh(): void {
    setIsLoading(true);
    setError(null);
    void loadFirst();
  }

  async function handleLoadMore(): Promise<void> {
    if (nextCursor === null || isLoadingMore) {
      return;
    }

    setIsLoadingMore(true);
    setError(null);

    try {
      const page = await listAudit({ cursor: nextCursor, limit: 20 });

      setEntries((current) => [...current, ...page.items]);
      setNextCursor(page.nextCursor);
    } catch (caught) {
      setError(getErrorMessage(caught));
    } finally {
      setIsLoadingMore(false);
    }
  }

  return (
    <section className="card stack">
      <div className="section-heading">
        <h2>{t('admin.audit')}</h2>
        <button
          className="button button-secondary button-sm"
          disabled={isLoading}
          onClick={() => {
            handleRefresh();
          }}
          type="button"
        >
          {t('admin.refresh')}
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
        <Loading label={t('admin.loadingAudit')} />
      ) : entries.length === 0 ? (
        <p className="muted">{t('admin.noEntries')}</p>
      ) : (
        <div className="audit-list">
          {entries.map((entry) => (
            <article className="audit-row" key={entry.id}>
              <div>
                <strong>{entry.action}</strong>
                <p className="muted">
                  {entry.targetType} · <code>{entry.targetId}</code>
                </p>
                <p className="muted">
                  {t('admin.actor')} <code>{entry.actorId}</code> ·{' '}
                  {formatDateTime(entry.createdAt)}
                </p>
              </div>
              <details>
                <summary>{t('admin.changes')}</summary>
                <pre>{JSON.stringify({ after: entry.after, before: entry.before }, null, 2)}</pre>
              </details>
            </article>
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
          {isLoadingMore ? t('common.loadingMore') : t('common.loadMore')}
        </button>
      )}
    </section>
  );
}
