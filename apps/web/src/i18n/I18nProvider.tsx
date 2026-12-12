import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import { setErrorFallback } from '../api/errors';
import { setClientMessages } from '../api/client';
import { formatDate, formatDateTime } from '../lib/format';
import { I18nContext, type I18nContextValue } from './i18n-context';
import { messages, type Locale, type MessageKey } from './messages';

const LOCALE_STORAGE_KEY = 'ihc.locale';

function isLocale(value: string | null): value is Locale {
  return value === 'ru' || value === 'en';
}

function detectLocale(): Locale {
  const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);

  if (isLocale(stored)) {
    return stored;
  }

  const languages = navigator.languages.length > 0 ? navigator.languages : [navigator.language];

  return languages.some((language) => language.toLowerCase().startsWith('ru')) ? 'ru' : 'en';
}

function interpolate(
  template: string,
  params?: Record<string, string | number | undefined>,
): string {
  if (params === undefined) {
    return template;
  }

  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = params[name];

    return value === undefined ? match : String(value);
  });
}

interface I18nProviderProps {
  children: ReactNode;
}

export function I18nProvider({ children }: I18nProviderProps): ReactElement {
  const [locale, setLocaleState] = useState<Locale>(detectLocale);

  const setLocale = useCallback((next: Locale): void => {
    setLocaleState(next);
  }, []);

  const t = useCallback(
    (key: MessageKey, params?: Record<string, string | number | undefined>): string =>
      interpolate(messages[locale][key], params),
    [locale],
  );

  const tp = useCallback(
    (key: string, count: number): string => {
      const category = new Intl.PluralRules(locale === 'ru' ? 'ru-RU' : 'en-US').select(count);
      const dictionary = messages[locale] as Partial<Record<string, string>>;

      return interpolate(
        dictionary[`${key}.${category}`] ?? dictionary[`${key}.other`] ?? dictionary[key] ?? key,
        { count },
      );
    },
    [locale],
  );

  const formatDateForLocale = useCallback(
    (value: string): string => formatDate(value, locale),
    [locale],
  );

  const formatDateTimeForLocale = useCallback(
    (value: string): string => formatDateTime(value, locale),
    [locale],
  );

  useEffect(() => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    document.documentElement.lang = locale;
    document.title = 'IHC';
  }, [locale]);

  useEffect(() => {
    setErrorFallback(t('common.error'));
    setClientMessages({
      network: t('error.network'),
      noDescription: t('error.serverNoDescription'),
      sessionExpired: t('error.sessionExpired'),
    });
  }, [locale, t]);

  const value = useMemo<I18nContextValue>(
    () => ({
      formatDate: formatDateForLocale,
      formatDateTime: formatDateTimeForLocale,
      locale,
      setLocale,
      t,
      tp,
    }),
    [formatDateForLocale, formatDateTimeForLocale, locale, setLocale, t, tp],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
