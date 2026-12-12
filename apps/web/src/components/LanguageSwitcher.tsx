import type { ReactElement } from 'react';
import { useI18n } from '../i18n/use-i18n';

export function LanguageSwitcher(): ReactElement {
  const { locale, setLocale, t } = useI18n();

  return (
    <div className="lang-switch" role="group" aria-label={t('common.language')}>
      <button
        aria-pressed={locale === 'ru'}
        className={locale === 'ru' ? 'is-active' : ''}
        onClick={() => {
          setLocale('ru');
        }}
        type="button"
      >
        RU
      </button>
      <button
        aria-pressed={locale === 'en'}
        className={locale === 'en' ? 'is-active' : ''}
        onClick={() => {
          setLocale('en');
        }}
        type="button"
      >
        EN
      </button>
    </div>
  );
}
