import { useState, type ReactElement } from 'react';
import { Link } from 'react-router-dom';
import type { UserSummary } from '@social-network/contracts';
import { ErrorBanner } from './ErrorBanner';
import { followUser, unfollowUser } from '../api/client';
import { getErrorMessage } from '../api/errors';
import { useAuth } from '../auth/use-auth';
import { useI18n } from '../i18n/use-i18n';
import { initials } from '../lib/format';

interface UserCardProps {
  onChanged?: (user: UserSummary) => void;
  user: UserSummary;
}

export function UserCard({ onChanged, user }: UserCardProps): ReactElement {
  const { user: currentUser } = useAuth();
  const { t } = useI18n();
  const [followOverride, setFollowOverride] = useState<boolean | null>(null);
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const isFollowing = followOverride ?? user.isFollowing;
  const isSelf = currentUser !== null && currentUser.id === user.id;

  async function handleToggle(): Promise<void> {
    if (isBusy) {
      return;
    }

    setIsBusy(true);
    setError(null);

    try {
      const state = isFollowing
        ? await unfollowUser(user.username)
        : await followUser(user.username);

      setFollowOverride(state.following);
      onChanged?.({ ...user, isFollowing: state.following });
    } catch (caught) {
      setError(getErrorMessage(caught));
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <article className="user-card">
      <Link className="user-card-main" to={`/profile/${user.username}`}>
        <span className="avatar" aria-hidden="true">
          {initials(user.displayName, user.username)}
        </span>
        <span className="user-card-text">
          <span className="user-card-name">
            {user.displayName ?? `@${user.username}`}
            {user.isPrivate && (
              <span className="chip chip-muted">{t('common.privateProfile')}</span>
            )}
          </span>
          <span className="muted">@{user.username}</span>
        </span>
      </Link>

      {!isSelf && (
        <button
          className={isFollowing ? 'button button-secondary button-sm' : 'button button-sm'}
          disabled={isBusy}
          onClick={() => {
            void handleToggle();
          }}
          type="button"
        >
          {isBusy ? t('common.busy') : isFollowing ? t('common.unfollow') : t('common.follow')}
        </button>
      )}

      {error !== null && (
        <div className="user-card-error">
          <ErrorBanner
            message={error}
            onDismiss={() => {
              setError(null);
            }}
          />
        </div>
      )}
    </article>
  );
}
