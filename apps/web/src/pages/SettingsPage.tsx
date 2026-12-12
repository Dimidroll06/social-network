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
import { useI18n } from '../i18n/use-i18n';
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
  const { locale, setLocale, t } = useI18n();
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
      setProfileNotice(t('settings.profileSaved'));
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
      setPrivacyNotice(t('settings.privacySaved'));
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
      setIdentityError(t('settings.identityMissing'));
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
      setIdentityNotice(t('settings.identitySaved'));
    } catch (caught) {
      setIdentityError(getErrorMessage(caught));
    } finally {
      setIsChangingIdentity(false);
    }
  }

  if (isLoading) {
    return <Loading label={t('settings.loading')} />;
  }

  if (loadError !== null) {
    return (
      <EmptyState
        text={loadError}
        title={t('settings.loadError')}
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

  if (profile === null) {
    return <Loading />;
  }

  return (
    <div className="page">
      <header className="timeline-header">
        <h1>{t('settings.title')}</h1>
      </header>

      <section className="card">
        <h2>{t('settings.language')}</h2>
        <div className="field">
          <label htmlFor="settings-language">{t('common.language')}</label>
          <select
            id="settings-language"
            value={locale}
            onChange={(event) => {
              setLocale(event.target.value === 'en' ? 'en' : 'ru');
            }}
          >
            <option value="ru">Русский</option>
            <option value="en">English</option>
          </select>
          <span className="field-hint">{t('common.languageHint')}</span>
        </div>
      </section>

      <section className="card">
        <h2>{t('settings.profile')}</h2>
        <form
          className="form"
          onSubmit={(event) => {
            void handleProfileSubmit(event);
          }}
        >
          <div className="field">
            <label htmlFor="settings-display-name">{t('settings.displayName')}</label>
            <input
              id="settings-display-name"
              maxLength={50}
              value={displayName}
              onChange={(event) => {
                setDisplayName(event.target.value);
              }}
            />
            <span className="field-hint">{t('settings.displayNameHint')}</span>
          </div>

          <div className="field">
            <label htmlFor="settings-bio">{t('settings.bio')}</label>
            <textarea
              id="settings-bio"
              maxLength={160}
              rows={3}
              value={bio}
              onChange={(event) => {
                setBio(event.target.value);
              }}
            />
            <span className="field-hint">{t('settings.bioHint')}</span>
          </div>

          <div className="field">
            <label htmlFor="settings-birthday">{t('settings.birthday')}</label>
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
            {isSavingProfile ? t('common.saving') : t('settings.saveProfile')}
          </button>
        </form>
      </section>

      <section className="card">
        <h2>{t('settings.privacy')}</h2>
        <form
          className="form"
          onSubmit={(event) => {
            void handlePrivacySubmit(event);
          }}
        >
          <AudienceSelect
            id="privacy-display-name"
            label={t('settings.privacyDisplayName')}
            value={privacy.displayNameVisibility}
            onChange={(value) => {
              setPrivacy({ ...privacy, displayNameVisibility: value });
            }}
          />
          <AudienceSelect
            id="privacy-bio"
            label={t('settings.privacyBio')}
            value={privacy.bioVisibility}
            onChange={(value) => {
              setPrivacy({ ...privacy, bioVisibility: value });
            }}
          />
          <AudienceSelect
            id="privacy-birthday"
            label={t('settings.privacyBirthday')}
            value={privacy.birthdayVisibility}
            onChange={(value) => {
              setPrivacy({ ...privacy, birthdayVisibility: value });
            }}
          />
          <AudienceSelect
            id="privacy-follow-lists"
            label={t('settings.privacyFollowLists')}
            value={privacy.followListsVisibility}
            onChange={(value) => {
              setPrivacy({ ...privacy, followListsVisibility: value });
            }}
          />

          <label className="switch-row" htmlFor="privacy-private">
            <span className="switch-text">
              <strong>{t('settings.privateAccount')}</strong>
              <span className="muted">{t('settings.privateAccountHint')}</span>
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
            {isSavingPrivacy ? t('common.saving') : t('settings.savePrivacy')}
          </button>
        </form>
      </section>

      <section className="card">
        <h2>{t('settings.identity')}</h2>
        <p className="muted">{t('settings.identityHint', { email: profile.email })}</p>
        <form
          className="form"
          onSubmit={(event) => {
            void handleIdentitySubmit(event);
          }}
        >
          <div className="field">
            <label htmlFor="identity-username">{t('settings.newUsername')}</label>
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
            <label htmlFor="identity-email">{t('settings.newEmail')}</label>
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
            <label htmlFor="identity-password">{t('settings.currentPassword')}</label>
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
            {isChangingIdentity ? t('common.saving') : t('settings.changeIdentity')}
          </button>
        </form>
      </section>
    </div>
  );
}
