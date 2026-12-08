import { createContext } from 'react';
import type { Locale, TranslationDictionary } from '../lib/i18n';

export interface I18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  toggleLocale: () => void;
  t: TranslationDictionary;
}

export const I18nContext = createContext<I18nContextValue | null>(null);
