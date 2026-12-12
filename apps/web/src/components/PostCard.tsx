import { useState, type ReactElement } from 'react';
import { Link } from 'react-router-dom';
import type { PostView } from '@social-network/contracts';
import { deletePost, likePost, unlikePost, updatePost } from '../api/client';
import { getErrorMessage } from '../api/errors';
import { ErrorBanner } from './ErrorBanner';
import { useI18n } from '../i18n/use-i18n';
import { initials } from '../lib/format';

const MAX_POST_LENGTH = 500;

interface PostCardProps {
  currentUserId: string;
  onDeleted: (postId: string) => void;
  onUpdated: (post: PostView) => void;
  post: PostView;
}

function HeartIcon(): ReactElement {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M12 20.5 4.2 13a4.6 4.6 0 0 1 6.5-6.5l1.3 1.3 1.3-1.3A4.6 4.6 0 0 1 19.8 13Z" />
    </svg>
  );
}

export function PostCard({
  currentUserId,
  onDeleted,
  onUpdated,
  post,
}: PostCardProps): ReactElement {
  const { formatDateTime, t } = useI18n();
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [editText, setEditText] = useState<string>(post.text);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [isLiking, setIsLiking] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const isOwn = post.authorId === currentUserId;
  const trimmedEdit = editText.trim();
  const canSave = trimmedEdit.length > 0 && trimmedEdit !== post.text && !isSaving;
  const wasEdited = post.updatedAt !== post.createdAt;

  async function handleLike(): Promise<void> {
    if (isLiking) {
      return;
    }

    setIsLiking(true);
    setError(null);

    try {
      const state = post.likedByMe ? await unlikePost(post.id) : await likePost(post.id);

      onUpdated({ ...post, likeCount: state.likeCount, likedByMe: state.liked });
    } catch (caught) {
      setError(getErrorMessage(caught));
    } finally {
      setIsLiking(false);
    }
  }

  async function handleSave(): Promise<void> {
    if (!canSave) {
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      const updated = await updatePost(post.id, trimmedEdit);

      onUpdated({ ...post, ...updated });
      setIsEditing(false);
    } catch (caught) {
      setError(getErrorMessage(caught));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete(): Promise<void> {
    if (isDeleting) {
      return;
    }

    if (!window.confirm(t('post.deleteConfirm'))) {
      return;
    }

    setIsDeleting(true);
    setError(null);

    try {
      await deletePost(post.id);
      onDeleted(post.id);
    } catch (caught) {
      setError(getErrorMessage(caught));
      setIsDeleting(false);
    }
  }

  return (
    <article className="post-card">
      <Link
        className="post-avatar"
        to={`/profile/${post.author.username}`}
        aria-label={t('post.profileLink', { username: post.author.username })}
      >
        <span className="avatar" aria-hidden="true">
          {initials(post.author.displayName, post.author.username)}
        </span>
      </Link>

      <div className="post-body">
        <header className="post-header">
          <Link className="post-author" to={`/profile/${post.author.username}`}>
            <span className="post-author-name">
              {post.author.displayName ?? `@${post.author.username}`}
            </span>
            <span className="post-author-handle">@{post.author.username}</span>
            <time className="post-author-time" dateTime={post.createdAt}>
              · {formatDateTime(post.createdAt)}
            </time>
            {wasEdited && <span className="post-author-time">· {t('post.edited')}</span>}
          </Link>

          {isOwn && !isEditing && (
            <div className="post-actions">
              <button
                className="button button-ghost button-sm"
                onClick={() => {
                  setEditText(post.text);
                  setIsEditing(true);
                }}
                type="button"
              >
                {t('common.edit')}
              </button>
              <button
                className="button button-ghost button-sm button-danger"
                disabled={isDeleting}
                onClick={() => {
                  void handleDelete();
                }}
                type="button"
              >
                {isDeleting ? t('common.deleting') : t('common.delete')}
              </button>
            </div>
          )}
        </header>

        {isEditing ? (
          <div className="post-edit">
            <textarea
              className="composer-input"
              maxLength={MAX_POST_LENGTH}
              value={editText}
              onChange={(event) => {
                setEditText(event.target.value);
              }}
            />
            <div className="composer-footer">
              <span className="counter">
                {String(editText.length)} / {String(MAX_POST_LENGTH)}
              </span>
              <div className="inline-actions">
                <button
                  className="button button-secondary button-sm"
                  disabled={isSaving}
                  onClick={() => {
                    setIsEditing(false);
                  }}
                  type="button"
                >
                  {t('common.cancel')}
                </button>
                <button
                  className="button button-sm"
                  disabled={!canSave}
                  onClick={() => {
                    void handleSave();
                  }}
                  type="button"
                >
                  {isSaving ? t('common.saving') : t('common.save')}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <p className="post-text">{post.text}</p>
        )}

        {error !== null && (
          <ErrorBanner
            message={error}
            onDismiss={() => {
              setError(null);
            }}
          />
        )}

        {!isEditing && (
          <footer className="post-footer">
            <button
              aria-label={post.likedByMe ? t('post.unlike') : t('post.like')}
              aria-pressed={post.likedByMe}
              className={post.likedByMe ? 'like-button is-liked' : 'like-button'}
              disabled={isLiking}
              onClick={() => {
                void handleLike();
              }}
              type="button"
            >
              <HeartIcon />
              <span className="like-count">{String(post.likeCount)}</span>
            </button>
          </footer>
        )}
      </div>
    </article>
  );
}
