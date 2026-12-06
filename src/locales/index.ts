import uz, { type TranslationSchema } from './uz';
import ru from './ru';
import en from './en';
import type { LanguageCode } from '@/types';

const LOCALES: Record<LanguageCode, TranslationSchema> = { uz, ru, en };

export function getTranslations(lang: LanguageCode = 'uz'): TranslationSchema {
  return LOCALES[lang] || uz;
}

export function tInterpolate(template: string, vars: Record<string, string | number> = {}): string {
  return Object.entries(vars).reduce(
    (acc, [key, val]) => acc.replaceAll(`{${key}}`, String(val)),
    template,
  );
}

export function formatLocalizedDate(input: string | number | Date | undefined | null, lang: LanguageCode = 'uz'): string {
  if (!input) return '—';
  const date = typeof input === 'number' ? new Date(input > 1e12 ? input : input * 1000) : new Date(input);
  if (Number.isNaN(date.getTime())) return '—';
  const localeMap: Record<LanguageCode, string> = { uz: 'uz-UZ', ru: 'ru-RU', en: 'en-US' };
  try {
    return new Intl.DateTimeFormat(localeMap[lang], {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function pickLocalized<T extends Record<string, unknown>>(
  obj: T | null | undefined,
  baseKey: string,
  lang: LanguageCode,
): string {
  if (!obj) return '';
  const suffix = lang === 'ru' ? 'Ru' : lang === 'en' ? 'En' : 'Uz';
  const val = obj[`${baseKey}${suffix}`] ?? obj[`${baseKey}Uz`];
  return typeof val === 'string' ? val : '';
}
