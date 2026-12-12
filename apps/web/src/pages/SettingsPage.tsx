import { useEffect, useState, type SyntheticEvent, type ReactElement } from 'react';
import type {
  ChangeIdentityBody,
  OwnProfile,
  PrivacySettings,
  UpdateProfileBody,
} from '@social-network/contracts';
import { changeIdentity, getOwnProfile, updateOwnProfile, updatePrivacy } from '../api/client';
import { getErrorMessage } from '../api/errors';
import { useAuth } from '../auth/use-auth';
import { AudienceSelect } from '../components/AudienceSelect';
import { ErrorBanner } from '../components/ErrorBanner';
import { Loading } from '../components/Loading';
import { EmptyState } from '../components/StateCard';

const DEFAULT_PRIVACY: PrivacySettings = {
  bioVisibility: 'everyone',
  birthdayVisibility: 'friends',
  displayNameVisibility: 'everyone',
  followListsVisibility: 'everyone',
  isPrivate: false,
};

export function SettingsPage(): ReactElement {
  const { applySession } = useAuth();
  const [profile, setProfile] = useState<OwnProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState<string>('');
  const [bio, setBio] = useState<string>('');
  const [birthday, setBirthday] = useState<string>('');
  const [privacy, setPrivacy] = useState<PrivacySettings>(DEFAULT_PRIVACY);
  const [isSavingProfile, setIsSavingProfile] = useState<boolean>(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [isSavingPrivacy, setIsSavingPrivacy] = useState<boolean>(false);
  const [privacyError, setPrivacyError] = useState<string | null>(null);
  const [privacyNotice, setPrivacyNotice] = useState<string | null>(null);
  const [identityUsername, setIdentityUsername] = useState<string>('');
  const [identityEmail, setIdentityEmail] = useState<string>('');
  const [currentPassword, setCurrentPassword] = useState<string>('');
  const [isChangingIdentity, setIsChangingIdentity] = useState<boolean>(false);
  const [identityError, setIdentityError] = useState<string | null>(null);
  const [identityNotice, setIdentityNotice] = useState<string | null>(null);

  async function loadProfile(): Promise<void> {
    try {
      const data = await getOwnProfile();

      setProfile(data);
      setDisplayName(data.displayName ?? '');
      setBio(data.bio ?? '');
      setBirthday(data.birthday ?? '');
      setPrivacy(data.privacy);
      setLoadError(null);
    } catch (caught) {
      setLoadError(getErrorMessage(caught));
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function load(): Promise<void> {
      try {
        const data = await getOwnProfile();

        if (!cancelled) {
          setProfile(data);
          setDisplayName(data.displayName ?? '');
          setBio(data.bio ?? '');
          setBirthday(data.birthday ?? '');
          setPrivacy(data.privacy);
          setLoadError(null);
        }
      } catch (caught) {
        if (!cancelled) {
          setLoadError(getErrorMessage(caught));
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
    setLoadError(null);
    void loadProfile();
  }

  async function handleProfileSubmit(event: SyntheticEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();

    if (isSavingProfile) {
      return;
    }

    setIsSavingProfile(true);
    setProfileError(null);
    setProfileNotice(null);

    const trimmedName = displayName.trim();
    const trimmedBio = bio.trim();
    const body: UpdateProfileBody = {
      bio: trimmedBio.length === 0 ? null : trimmedBio,
      birthday: birthday.length === 0 ? null : birthday,
      displayName: trimmedName.length === 0 ? null : trimmedName,
    };

    try {
      const updated = await updateOwnProfile(body);

      setProfile(updated);
      setDisplayName(updated.displayName ?? '');
      setBio(updated.bio ?? '');
      setBirthday(updated.birthday ?? '');
      setProfileNotice('Профиль сохранён.');
    } catch (caught) {
      setProfileError(getErrorMessage(caught));
    } finally {
      setIsSavingProfile(false);
    }
  }

  async function handlePrivacySubmit(event: SyntheticEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();

    if (isSavingPrivacy) {
      return;
    }

    setIsSavingPrivacy(true);
    setPrivacyError(null);
    setPrivacyNotice(null);

    try {
      const updated = await updatePrivacy(privacy);

      setProfile(updated);
      setPrivacy(updated.privacy);
      setPrivacyNotice('Настройки приватности сохранены.');
    } catch (caught) {
      setPrivacyError(getErrorMessage(caught));
    } finally {
      setIsSavingPrivacy(false);
    }
  }

  async function handleIdentitySubmit(event: SyntheticEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();

    if (isChangingIdentity || profile === null) {
      return;
    }

    const nextUsername = identityUsername.trim();
    const nextEmail = identityEmail.trim();
    const body: ChangeIdentityBody = { currentPassword };

    if (nextUsername.length > 0 && nextUsername !== profile.username) {
      body.username = nextUsername;
    }

    if (nextEmail.length > 0 && nextEmail !== profile.email) {
      body.email = nextEmail;
    }

    if (body.username === undefined && body.email === undefined) {
      setIdentityError('Укажите новый username или email.');
      return;
    }

    setIsChangingIdentity(true);
    setIdentityError(null);
    setIdentityNotice(null);

    try {
      const session = await changeIdentity(body);

      applySession(session);
      const updated = await getOwnProfile();

      setProfile(updated);
      setDisplayName(updated.displayName ?? '');
      setBio(updated.bio ?? '');
      setBirthday(updated.birthday ?? '');
      setCurrentPassword('');
      setIdentityUsername('');
      setIdentityEmail('');
      setIdentityNotice('Данные входа обновлены.');
    } catch (caught) {
      setIdentityError(getErrorMessage(caught));
    } finally {
      setIsChangingIdentity(false);
    }
  }

  if (isLoading) {
    return <Loading label="Загружаем настройки…" />;
  }

  if (loadError !== null) {
    return (
      <EmptyState
        text={loadError}
        title="Не удалось загрузить настройки"
        action={
          <button
            className="button button-secondary"
            onClick={() => {
              handleRetry();
            }}
            type="button"
          >
            Повторить
          </button>
        }
      />
    );
  }

  if (profile === null) {
    return <Loading />;
  }

  return (
    <div className="stack">
      <div className="page-heading">
        <div>
          <h1>Настройки</h1>
          <p className="muted">Профиль, приватность и данные входа.</p>
        </div>
      </div>

      <section className="card">
        <h2>Профиль</h2>
        <form
          className="form"
          onSubmit={(event) => {
            void handleProfileSubmit(event);
          }}
        >
          <div className="field">
            <label htmlFor="settings-display-name">Отображаемое имя</label>
            <input
              id="settings-display-name"
              maxLength={50}
              value={displayName}
              onChange={(event) => {
                setDisplayName(event.target.value);
              }}
            />
            <span className="field-hint">Пустое поле скрывает имя в профиле.</span>
          </div>

          <div className="field">
            <label htmlFor="settings-bio">О себе</label>
            <textarea
              id="settings-bio"
              maxLength={160}
              rows={3}
              value={bio}
              onChange={(event) => {
                setBio(event.target.value);
              }}
            />
            <span className="field-hint">До 160 символов.</span>
          </div>

          <div className="field">
            <label htmlFor="settings-birthday">День рождения</label>
            <input
              id="settings-birthday"
              type="date"
              value={birthday}
              onChange={(event) => {
                setBirthday(event.target.value);
              }}
            />
          </div>

          {profileError !== null && (
            <ErrorBanner
              message={profileError}
              onDismiss={() => {
                setProfileError(null);
              }}
            />
          )}
          {profileNotice !== null && <p className="notice">{profileNotice}</p>}

          <button className="button" disabled={isSavingProfile} type="submit">
            {isSavingProfile ? 'Сохраняем…' : 'Сохранить профиль'}
          </button>
        </form>
      </section>

      <section className="card">
        <h2>Приватность</h2>
        <form
          className="form"
          onSubmit={(event) => {
            void handlePrivacySubmit(event);
          }}
        >
          <AudienceSelect
            id="privacy-display-name"
            label="Кто видит отображаемое имя"
            value={privacy.displayNameVisibility}
            onChange={(value) => {
              setPrivacy({ ...privacy, displayNameVisibility: value });
            }}
          />
          <AudienceSelect
            id="privacy-bio"
            label="Кто видит «О себе»"
            value={privacy.bioVisibility}
            onChange={(value) => {
              setPrivacy({ ...privacy, bioVisibility: value });
            }}
          />
          <AudienceSelect
            id="privacy-birthday"
            label="Кто видит день рождения"
            value={privacy.birthdayVisibility}
            onChange={(value) => {
              setPrivacy({ ...privacy, birthdayVisibility: value });
            }}
          />
          <AudienceSelect
            id="privacy-follow-lists"
            label="Кто видит списки подписчиков и подписок"
            value={privacy.followListsVisibility}
            onChange={(value) => {
              setPrivacy({ ...privacy, followListsVisibility: value });
            }}
          />

          <label className="switch-row" htmlFor="privacy-private">
            <span className="switch-text">
              <strong>Закрытый аккаунт</strong>
              <span className="muted">
                Публикации видят только друзья. Подписка при этом остаётся открытой.
              </span>
            </span>
            <input
              checked={privacy.isPrivate}
              id="privacy-private"
              type="checkbox"
              onChange={(event) => {
                setPrivacy({ ...privacy, isPrivate: event.target.checked });
              }}
            />
          </label>

          {privacyError !== null && (
            <ErrorBanner
              message={privacyError}
              onDismiss={() => {
                setPrivacyError(null);
              }}
            />
          )}
          {privacyNotice !== null && <p className="notice">{privacyNotice}</p>}

          <button className="button" disabled={isSavingPrivacy} type="submit">
            {isSavingPrivacy ? 'Сохраняем…' : 'Сохранить приватность'}
          </button>
        </form>
      </section>

      <section className="card">
        <h2>Данные входа</h2>
        <p className="muted">
          Текущий email: {profile.email}. Смена username освобождает старое имя.
        </p>
        <form
          className="form"
          onSubmit={(event) => {
            void handleIdentitySubmit(event);
          }}
        >
          <div className="field">
            <label htmlFor="identity-username">Новый username</label>
            <input
              id="identity-username"
              maxLength={32}
              pattern="[A-Za-z0-9_]{3,32}"
              placeholder={profile.username}
              value={identityUsername}
              onChange={(event) => {
                setIdentityUsername(event.target.value);
              }}
            />
          </div>

          <div className="field">
            <label htmlFor="identity-email">Новый email</label>
            <input
              id="identity-email"
              placeholder={profile.email}
              type="email"
              value={identityEmail}
              onChange={(event) => {
                setIdentityEmail(event.target.value);
              }}
            />
          </div>

          <div className="field">
            <label htmlFor="identity-password">Текущий пароль</label>
            <input
              autoComplete="current-password"
              id="identity-password"
              required
              type="password"
              value={currentPassword}
              onChange={(event) => {
                setCurrentPassword(event.target.value);
              }}
            />
          </div>

          {identityError !== null && (
            <ErrorBanner
              message={identityError}
              onDismiss={() => {
                setIdentityError(null);
              }}
            />
          )}
          {identityNotice !== null && <p className="notice">{identityNotice}</p>}

          <button className="button" disabled={isChangingIdentity} type="submit">
            {isChangingIdentity ? 'Обновляем…' : 'Изменить данные входа'}
          </button>
        </form>
      </section>
    </div>
  );
}
