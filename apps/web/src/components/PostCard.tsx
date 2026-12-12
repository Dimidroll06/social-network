import { useState, type ReactElement } from 'react';
import { Link } from 'react-router-dom';
import type { PostView } from '@social-network/contracts';
import { deletePost, likePost, unlikePost, updatePost } from '../api/client';
import { getErrorMessage } from '../api/errors';
import { ErrorBanner } from './ErrorBanner';
import { formatDateTime, initials } from '../lib/format';

const MAX_POST_LENGTH = 500;

interface PostCardProps {
  currentUserId: string;
  onDeleted: (postId: string) => void;
  onUpdated: (post: PostView) => void;
  post: PostView;
}

export function PostCard({
  currentUserId,
  onDeleted,
  onUpdated,
  post,
}: PostCardProps): ReactElement {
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

    if (!window.confirm('Удалить пост? Это действие нельзя отменить.')) {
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
      <header className="post-header">
        <Link className="post-author" to={`/profile/${post.author.username}`}>
          <span className="avatar" aria-hidden="true">
            {initials(post.author.displayName, post.author.username)}
          </span>
          <span className="post-author-text">
            <span className="post-author-name">
              {post.author.displayName ?? `@${post.author.username}`}
            </span>
            <span className="muted">
              @{post.author.username} ·{' '}
              <time dateTime={post.createdAt}>{formatDateTime(post.createdAt)}</time>
              {wasEdited && ' · изменён'}
            </span>
          </span>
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
              Изменить
            </button>
            <button
              className="button button-ghost button-sm button-danger"
              disabled={isDeleting}
              onClick={() => {
                void handleDelete();
              }}
              type="button"
            >
              {isDeleting ? 'Удаляем…' : 'Удалить'}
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
                Отмена
              </button>
              <button
                className="button button-sm"
                disabled={!canSave}
                onClick={() => {
                  void handleSave();
                }}
                type="button"
              >
                {isSaving ? 'Сохраняем…' : 'Сохранить'}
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
            aria-pressed={post.likedByMe}
            className={post.likedByMe ? 'like-button is-liked' : 'like-button'}
            disabled={isLiking}
            onClick={() => {
              void handleLike();
            }}
            type="button"
          >
            <span>Нравится</span>
            <span className="like-count">{String(post.likeCount)}</span>
          </button>
        </footer>
      )}
    </article>
  );
}
