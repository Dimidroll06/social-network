import { useEffect, useState, type ReactElement } from 'react';
import { Link, useParams } from 'react-router-dom';
import { PROFILE_ERROR_CODES, type PostView, type UserProfile } from '@social-network/contracts';
import { followUser, getProfile, getUserPosts, unfollowUser } from '../api/client';
import { getErrorMessage, isApiCode } from '../api/errors';
import { useAuth } from '../auth/use-auth';
import { useI18n } from '../i18n/use-i18n';
import { ErrorBanner } from '../components/ErrorBanner';
import { FollowLists } from '../components/FollowLists';
import { Loading } from '../components/Loading';
import { PostCard } from '../components/PostCard';
import { EmptyState } from '../components/StateCard';
import { initials } from '../lib/format';

export function ProfilePage(): ReactElement {
  const { t } = useI18n();
  const { username } = useParams<{ username: string }>();

  if (username === undefined) {
    return <EmptyState text={t('profile.missingUsername')} title={t('profile.notFound')} />;
  }

  return <ProfileView key={username} username={username} />;
}

interface ProfileViewProps {
  username: string;
}

function ProfileView({ username }: ProfileViewProps): ReactElement {
  const { user } = useAuth();
  const { formatDate, t, tp } = useI18n();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isHidden, setIsHidden] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [posts, setPosts] = useState<PostView[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [postsOwnerId, setPostsOwnerId] = useState<string | null>(null);
  const [postsReloadKey, setPostsReloadKey] = useState<number>(0);
  const [isPostsLoadingMore, setIsPostsLoadingMore] = useState<boolean>(false);
  const [postsError, setPostsError] = useState<string | null>(null);
  const [isFollowBusy, setIsFollowBusy] = useState<boolean>(false);
  const [followError, setFollowError] = useState<string | null>(null);

  const profileId = profile === null ? null : profile.id;
  const canViewPosts = profile?.canViewPosts ?? false;

  async function loadProfile(): Promise<void> {
    try {
      const data = await getProfile(username);

      setProfile(data);
      setError(null);
      setIsHidden(false);
    } catch (caught) {
      if (isApiCode(caught, PROFILE_ERROR_CODES.Hidden)) {
        setIsHidden(true);
        setError(null);
      } else {
        setError(getErrorMessage(caught));
      }
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function load(): Promise<void> {
      try {
        const data = await getProfile(username);

        if (!cancelled) {
          setProfile(data);
          setError(null);
          setIsHidden(false);
        }
      } catch (caught) {
        if (!cancelled) {
          if (isApiCode(caught, PROFILE_ERROR_CODES.Hidden)) {
            setIsHidden(true);
            setError(null);
          } else {
            setError(getErrorMessage(caught));
          }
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
  }, [username]);

  function handleRetry(): void {
    setIsLoading(true);
    setError(null);
    setIsHidden(false);
    setProfile(null);
    setFollowError(null);
    void loadProfile();
  }

  useEffect(() => {
    if (profileId === null || !canViewPosts) {
      return undefined;
    }

    const targetId = profileId;
    let cancelled = false;

    async function loadPosts(): Promise<void> {
      try {
        const page = await getUserPosts(username, { limit: 20 });

        if (!cancelled) {
          setPosts(page.items);
          setNextCursor(page.nextCursor);
          setPostsError(null);
        }
      } catch (caught) {
        if (!cancelled) {
          setPostsError(getErrorMessage(caught));
        }
      } finally {
        if (!cancelled) {
          setPostsOwnerId(targetId);
        }
      }
    }

    void loadPosts();

    return () => {
      cancelled = true;
    };
  }, [canViewPosts, profileId, postsReloadKey, username]);

  async function handleLoadMorePosts(): Promise<void> {
    if (profile === null || nextCursor === null || isPostsLoadingMore) {
      return;
    }

    setIsPostsLoadingMore(true);
    setPostsError(null);

    try {
      const page = await getUserPosts(profile.username, { cursor: nextCursor, limit: 20 });

      setPosts((current) => [...current, ...page.items]);
      setNextCursor(page.nextCursor);
    } catch (caught) {
      setPostsError(getErrorMessage(caught));
    } finally {
      setIsPostsLoadingMore(false);
    }
  }

  async function handleFollowToggle(): Promise<void> {
    if (profile === null || isFollowBusy) {
      return;
    }

    setIsFollowBusy(true);
    setFollowError(null);

    try {
      const state = profile.isFollowing
        ? await unfollowUser(profile.username)
        : await followUser(profile.username);

      setProfile((current) =>
        current === null
          ? current
          : {
              ...current,
              followersCount: current.canViewFollowLists
                ? state.followersCount
                : current.followersCount,
              isFollowing: state.following,
            },
      );
    } catch (caught) {
      setFollowError(getErrorMessage(caught));
    } finally {
      setIsFollowBusy(false);
    }
  }

  function handlePostUpdated(updated: PostView): void {
    setPosts((current) => current.map((post) => (post.id === updated.id ? updated : post)));
  }

  function handlePostDeleted(postId: string): void {
    setPosts((current) => current.filter((post) => post.id !== postId));
  }

  function handleRetryPosts(): void {
    setPostsOwnerId(null);
    setPostsError(null);
    setPostsReloadKey((value) => value + 1);
  }

  if (isLoading) {
    return <Loading label={t('profile.loading')} />;
  }

  if (isHidden) {
    return (
      <EmptyState
        text={t('profile.hiddenText', { username })}
        title={t('profile.hiddenTitle')}
        action={
          <Link className="button button-secondary" to="/search">
            {t('profile.findOthers')}
          </Link>
        }
      />
    );
  }

  if (error !== null) {
    return (
      <EmptyState
        text={error}
        title={t('profile.loadError')}
        action={
          <button
            className="button button-secondary"
            onClick={() => {
              handleRetry();
            }}
            type="button"
          >
            {t('common.retry')}
          </button>
        }
      />
    );
  }

  if (profile === null || user === null) {
    return <Loading />;
  }

  const isPostsLoading = profile.canViewPosts && postsOwnerId !== profile.id;

  const displayName = profile.displayName;
  const followersCount = profile.followersCount;
  const followingCount = profile.followingCount;
  const showFollowLists =
    profile.canViewFollowLists && followersCount !== null && followingCount !== null;

  return (
    <div className="page">
      <header className="timeline-header">
        <h1>{t('profile.title')}</h1>
      </header>

      <section className="profile-card">
        <span className="avatar avatar-xl" aria-hidden="true">
          {initials(displayName, profile.username)}
        </span>

        <div className="profile-main">
          <div className="profile-title">
            <h1>{displayName ?? `@${profile.username}`}</h1>
            {profile.isPrivate && <span className="chip">{t('common.privateProfile')}</span>}
            {displayName === null && (
              <span className="chip chip-muted">{t('profile.nameHidden')}</span>
            )}
          </div>
          <p className="muted profile-username">@{profile.username}</p>

          {profile.bio !== null && <p className="profile-bio">{profile.bio}</p>}
          {profile.birthday !== null && (
            <p className="muted">{t('profile.birthday', { date: formatDate(profile.birthday) })}</p>
          )}

          {showFollowLists && (
            <div className="profile-counts">
              <span>{tp('common.followers', followersCount)}</span>
              <span>{tp('common.following', followingCount)}</span>
            </div>
          )}

          <div className="profile-actions">
            {profile.isSelf ? (
              <Link className="button button-secondary" to="/settings">
                {t('profile.edit')}
              </Link>
            ) : (
              <button
                className={profile.isFollowing ? 'button button-secondary' : 'button'}
                disabled={isFollowBusy}
                onClick={() => {
                  void handleFollowToggle();
                }}
                type="button"
              >
                {isFollowBusy
                  ? t('common.busy')
                  : profile.isFollowing
                    ? t('common.unfollow')
                    : t('common.follow')}
              </button>
            )}
          </div>

          {followError !== null && (
            <ErrorBanner
              message={followError}
              onDismiss={() => {
                setFollowError(null);
              }}
            />
          )}
        </div>
      </section>

      {profile.canViewFollowLists && followersCount !== null && followingCount !== null ? (
        <FollowLists
          followersCount={followersCount}
          followingCount={followingCount}
          key={profile.username}
          username={profile.username}
        />
      ) : (
        <p className="card muted profile-note">{t('profile.listsHidden')}</p>
      )}

      <section className="profile-posts">
        <div className="section-heading">
          <h2>{t('profile.posts')}</h2>
        </div>

        {!profile.canViewPosts ? (
          <EmptyState text={t('profile.postsHiddenText')} title={t('profile.postsHiddenTitle')} />
        ) : (
          <>
            {postsError !== null && posts.length > 0 && (
              <ErrorBanner
                message={postsError}
                onDismiss={() => {
                  setPostsError(null);
                }}
              />
            )}

            {isPostsLoading ? (
              <Loading label={t('profile.postsLoading')} />
            ) : postsError !== null && posts.length === 0 ? (
              <EmptyState
                text={postsError}
                title={t('profile.postsLoadError')}
                action={
                  <button
                    className="button button-secondary"
                    onClick={handleRetryPosts}
                    type="button"
                  >
                    {t('common.retry')}
                  </button>
                }
              />
            ) : posts.length === 0 ? (
              <EmptyState text={t('profile.noPostsText')} title={t('profile.noPostsTitle')} />
            ) : (
              <div className="post-list">
                {posts.map((post) => (
                  <PostCard
                    currentUserId={user.id}
                    key={post.id}
                    post={post}
                    onDeleted={handlePostDeleted}
                    onUpdated={handlePostUpdated}
                  />
                ))}
              </div>
            )}

            {nextCursor !== null && !isPostsLoading && (
              <div className="load-more">
                <button
                  className="button button-secondary"
                  disabled={isPostsLoadingMore}
                  onClick={() => {
                    void handleLoadMorePosts();
                  }}
                  type="button"
                >
                  {isPostsLoadingMore ? t('common.loadingMore') : t('common.loadMore')}
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
