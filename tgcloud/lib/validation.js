import { EndpointError } from 'sdk';

export const SUPPORTED_LANGUAGES = ['uz', 'ru', 'en'];
export const SUPPORTED_THEMES = ['system', 'light', 'dark'];
export const SUPPORTED_FONT_SIZES = ['sm', 'md', 'lg', 'xl'];
export const QUIZ_DIFFICULTIES = ['easy', 'medium', 'hard', 'mixed'];
export const QUIZ_COUNTS = [5, 10, 20, 30];

export function normalizeLang(lang, fallback = 'uz') {
  if (typeof lang !== 'string') return fallback;
  const code = lang.toLowerCase().slice(0, 2);
  if (code === 'uz' || code === 'oz') return 'uz';
  if (code === 'ru') return 'ru';
  if (code === 'en') return 'en';
  return fallback;
}

export function normalizeSearchText(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[ʻ‘’ʼ'`"]/g, "'")
    .replace(/[—–-]/g, ' ')
    .replace(/[^\p{L}\p{N}\s']/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function assertPositiveInt(value, fieldName, { min = 1, max = 1_000_000_000 } = {}) {
  const num = Number(value);
  if (!Number.isInteger(num) || num < min || num > max) {
    throw new EndpointError(`Invalid ${fieldName}`, { code: 'INVALID_INPUT', field: fieldName });
  }
  return num;
}

export function assertOptionalPositiveInt(value, fieldName, opts) {
  if (value === undefined || value === null || value === '') return null;
  return assertPositiveInt(value, fieldName, opts);
}

export function assertNonEmptyString(value, fieldName, { min = 1, max = 20_000 } = {}) {
  if (typeof value !== 'string') {
    throw new EndpointError(`${fieldName} must be a string`, { code: 'INVALID_INPUT', field: fieldName });
  }
  const trimmed = value.trim();
  if (trimmed.length < min || trimmed.length > max) {
    throw new EndpointError(`${fieldName} length must be between ${min} and ${max}`, {
      code: 'INVALID_INPUT',
      field: fieldName,
    });
  }
  return trimmed;
}

export function parsePagination(input = {}, defaults = { page: 1, pageSize: 20, maxPageSize: 100 }) {
  const rawPage = Number(input.page ?? defaults.page);
  const rawSize = Number(input.pageSize ?? defaults.pageSize);
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;
  const pageSize =
    Number.isInteger(rawSize) && rawSize >= 1 ? Math.min(rawSize, defaults.maxPageSize ?? 100) : defaults.pageSize;
  return {
    page,
    pageSize,
    offset: (page - 1) * pageSize,
  };
}

export function todayDateString(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

export function yesterdayDateString(date = new Date()) {
  const d = new Date(date.getTime() - 86_400_000);
  return d.toISOString().slice(0, 10);
}
