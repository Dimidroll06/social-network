import { createContext } from 'react';
import type { Locale, MessageKey } from './messages';

export interface I18nContextValue {
  formatDate: (value: string) => string;
  formatDateTime: (value: string) => string;
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: MessageKey, params?: Record<string, string | number | undefined>) => string;
  tp: (key: string, count: number) => string;
}

export const I18nContext = createContext<I18nContextValue | null>(null);
