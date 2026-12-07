export interface TelegramWebAppUser {
  id: number;
  is_bot?: boolean;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  is_premium?: boolean;
  photo_url?: string;
}

export interface ServerlessCallError extends Error {
  type?: string;
  status?: number;
  parameters?: Record<string, unknown>;
}

interface TelegramButton {
  text: string;
  color?: string;
  textColor?: string;
  isVisible: boolean;
  isActive: boolean;
  setText(text: string): void;
  show(): void;
  hide(): void;
  enable(): void;
  disable(): void;
  showProgress(leaveActive?: boolean): void;
  hideProgress(): void;
  onClick(cb: () => void): void;
  offClick(cb: () => void): void;
}

export interface TelegramWebAppInstance {
  initData: string;
  initDataUnsafe: {
    user?: TelegramWebAppUser;
    start_param?: string;
    auth_date?: number;
  };
  version: string;
  platform: string;
  colorScheme: 'light' | 'dark';
  themeParams: Record<string, string>;
  isExpanded: boolean;
  viewportHeight: number;
  viewportStableHeight: number;
  BackButton: {
    isVisible: boolean;
    show(): void;
    hide(): void;
    onClick(cb: () => void): void;
    offClick(cb: () => void): void;
  };
  MainButton: TelegramButton;
  SecondaryButton?: TelegramButton;
  HapticFeedback: {
    impactOccurred(style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft'): void;
    notificationOccurred(type: 'error' | 'success' | 'warning'): void;
    selectionChanged(): void;
  };
  Serverless: {
    call<T = unknown>(
      name: string,
      input?: Record<string, unknown> | ((err: ServerlessCallError | null, result: T) => void),
      callback?: (err: ServerlessCallError | null, result: T) => void,
    ): void;
  };
  ready(): void;
  expand(): void;
  close(): void;
  enableClosingConfirmation(): void;
  disableClosingConfirmation(): void;
  setHeaderColor?(color: string): void;
  setBackgroundColor?(color: string): void;
  openTelegramLink(url: string): void;
  openLink(url: string): void;
  showAlert(message: string, cb?: () => void): void;
  showConfirm(message: string, cb?: (ok: boolean) => void): void;
  onEvent(eventType: string, cb: () => void): void;
  offEvent(eventType: string, cb: () => void): void;
}

declare global {
  interface Window {
    Telegram?: {
      WebApp?: TelegramWebAppInstance;
    };
  }
}

export function getWebApp(): TelegramWebAppInstance | null {
  if (typeof window === 'undefined') return null;
  return window.Telegram?.WebApp ?? null;
}

export function isTelegramRuntime(): boolean {
  const wa = getWebApp();
  return Boolean(wa && typeof wa.initData === 'string' && wa.initData.length > 0 && wa.Serverless?.call);
}

export function isTelegramWebViewWithoutInitData(): boolean {
  const wa = getWebApp();
  return Boolean(wa && wa.platform && wa.platform !== 'unknown' && (!wa.initData || wa.initData.length === 0));
}

export function getTelegramUserHint(): TelegramWebAppUser | null {
  return getWebApp()?.initDataUnsafe?.user ?? null;
}

export function initTelegramWebApp(): { colorScheme: 'light' | 'dark'; startParam: string | null; langHint: string } {
  const wa = getWebApp();
  if (!wa) {
    const prefersDark = typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;
    return { colorScheme: prefersDark ? 'dark' : 'light', startParam: null, langHint: 'uz' };
  }
  try {
    wa.ready();
    wa.expand();
  } catch {
    // Ignore outside Telegram
  }
  return {
    colorScheme: wa.colorScheme === 'dark' ? 'dark' : 'light',
    startParam: wa.initDataUnsafe?.start_param ?? null,
    langHint: wa.initDataUnsafe?.user?.language_code ?? 'uz',
  };
}

export function hapticImpact(style: 'light' | 'medium' | 'heavy' = 'light'): void {
  try {
    getWebApp()?.HapticFeedback?.impactOccurred(style);
  } catch {
    // noop
  }
}

export function hapticNotification(type: 'success' | 'warning' | 'error'): void {
  try {
    getWebApp()?.HapticFeedback?.notificationOccurred(type);
  } catch {
    // noop
  }
}

export function hapticSelection(): void {
  try {
    getWebApp()?.HapticFeedback?.selectionChanged();
  } catch {
    // noop
  }
}

export function shareArticleViaTelegram(articleNumber: number, title: string, excerpt: string): void {
  const wa = getWebApp();
  const shareUrl = `https://t.me/ConstitutionUzBot?start=art_${articleNumber}`;
  const text = `${title}\n\n${excerpt.slice(0, 220)}...\n\n@ConstitutionUzBot`;
  const tgShare = `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(text)}`;
  if (wa?.openTelegramLink) {
    wa.openTelegramLink(tgShare);
  } else if (typeof window !== 'undefined') {
    window.open(tgShare, '_blank', 'noopener,noreferrer');
  }
}

export function openTelegramUserProfile(
  tgId: number,
  username?: string | null,
): 'tme' | 'bot_fallback' | 'browser' {
  const wa = getWebApp();
  const cleanUser = username ? username.replace(/^@/, '').trim() : '';
  if (cleanUser) {
    const tmeUrl = `https://t.me/${cleanUser}`;
    if (wa?.openTelegramLink) {
      wa.openTelegramLink(tmeUrl);
      return 'tme';
    }
    if (typeof window !== 'undefined') {
      window.open(tmeUrl, '_blank', 'noopener,noreferrer');
    }
    return 'browser';
  }

  if (isTelegramRuntime()) {
    // Raw tg://user?id= from inside Mini App WebView fails without a bot-resolved access_hash;
    // callers send the bot-resolved inline button and switch directly to the bot chat.
    return 'bot_fallback';
  }

  const tgUrl = `tg://user?id=${Number(tgId)}`;
  if (typeof window !== 'undefined') {
    window.open(tgUrl, '_blank', 'noopener,noreferrer');
  }
  return 'browser';
}

export function openTelegramBotChat(botUsername = 'ConstitutionUzBot'): void {
  const cleanBot = botUsername.replace(/^@/, '').trim() || 'ConstitutionUzBot';
  const url = `https://t.me/${cleanBot}`;
  const wa = getWebApp();
  if (wa?.openTelegramLink) {
    wa.openTelegramLink(url);
  } else if (typeof window !== 'undefined') {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}
