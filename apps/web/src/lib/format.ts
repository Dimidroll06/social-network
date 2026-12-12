import type { Locale } from '../i18n/messages';

const INTL_LOCALES: Record<Locale, string> = {
  en: 'en-US',
  ru: 'ru-RU',
};

const dateTimeFormatters = new Map<Locale, Intl.DateTimeFormat>();
const dateFormatters = new Map<Locale, Intl.DateTimeFormat>();

function getDateTimeFormatter(locale: Locale): Intl.DateTimeFormat {
  const cached = dateTimeFormatters.get(locale);

  if (cached !== undefined) {
    return cached;
  }

  const formatter = new Intl.DateTimeFormat(INTL_LOCALES[locale], {
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  dateTimeFormatters.set(locale, formatter);

  return formatter;
}

function getDateFormatter(locale: Locale): Intl.DateTimeFormat {
  const cached = dateFormatters.get(locale);

  if (cached !== undefined) {
    return cached;
  }

  const formatter = new Intl.DateTimeFormat(INTL_LOCALES[locale], {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  dateFormatters.set(locale, formatter);

  return formatter;
}

export function formatDateTime(value: string, locale: Locale = 'ru'): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return getDateTimeFormatter(locale).format(date);
}

export function formatDate(value: string, locale: Locale = 'ru'): string {
  const date = new Date(`${value}T00:00:00.000Z`);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return getDateFormatter(locale).format(date);
}

export function initials(displayName: string | null, username: string): string {
  const source = displayName ?? username;
  const trimmed = source.trim();

  if (trimmed.length === 0) {
    return '?';
  }

  return trimmed.slice(0, 1).toUpperCase();
}
