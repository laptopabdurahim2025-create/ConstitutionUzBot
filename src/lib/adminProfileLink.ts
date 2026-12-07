import { apiClient } from '@/services/api';
import { getWebApp, openTelegramBotChat, openTelegramUserProfile } from '@/services/telegram';
import type { TranslationSchema } from '@/locales/uz';

export async function openUserTelegramProfileWithFallback(
  user: { tgId: number; username?: string | null },
  pushToast: (type: 'success' | 'error' | 'info', message: string) => void,
  t: TranslationSchema,
): Promise<void> {
  const mode = openTelegramUserProfile(user.tgId, user.username);
  if (mode === 'tme' || mode === 'browser') {
    return;
  }

  try {
    const res = (await apiClient.adminUpdateUser({
      action: 'send_profile_link',
      targetTgId: user.tgId,
    })) as { sent?: boolean; privacyRestricted?: boolean; botUsername?: string };

    if (res?.privacyRestricted) {
      const wa = getWebApp();
      if (wa?.showAlert) {
        wa.showAlert(t.admin.profilePrivacyRestricted);
      }
      pushToast('error', t.admin.profilePrivacyRestricted);
      return;
    }

    pushToast('info', t.admin.profileLinkFallback);
    openTelegramBotChat(res?.botUsername || 'ConstitutionUzBot');
  } catch (err) {
    pushToast('error', err instanceof Error ? err.message : t.common.errorTitle);
  }
}
