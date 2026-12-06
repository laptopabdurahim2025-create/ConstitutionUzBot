import { db, EndpointError } from 'sdk';
import { eq } from 'sdk/db';
import { userPreferences } from '../schema.js';
import { ensureCoreSeeded } from '../lib/seed.js';
import { upsertTelegramUser } from '../lib/users.js';
import { SUPPORTED_FONT_SIZES, SUPPORTED_LANGUAGES, SUPPORTED_THEMES } from '../lib/validation.js';

export default async function (input, ctx) {
  await ensureCoreSeeded();
  const { user, preferences } = await upsertTelegramUser(ctx.initData.user);

  const next = {
    uiLanguage: preferences.uiLanguage,
    readingLanguage: preferences.readingLanguage,
    theme: preferences.theme,
    fontSize: preferences.fontSize,
    dailyGoal: preferences.dailyGoal,
    notificationsEnabled: preferences.notificationsEnabled,
    updatedAt: new Date(),
  };

  if (input?.uiLanguage !== undefined) {
    if (!SUPPORTED_LANGUAGES.includes(input.uiLanguage)) {
      throw new EndpointError('Unsupported UI language', { code: 'INVALID_LANGUAGE' });
    }
    next.uiLanguage = input.uiLanguage;
  }
  if (input?.readingLanguage !== undefined) {
    if (!SUPPORTED_LANGUAGES.includes(input.readingLanguage)) {
      throw new EndpointError('Unsupported reading language', { code: 'INVALID_LANGUAGE' });
    }
    next.readingLanguage = input.readingLanguage;
  }
  if (input?.theme !== undefined) {
    if (!SUPPORTED_THEMES.includes(input.theme)) {
      throw new EndpointError('Unsupported theme', { code: 'INVALID_THEME' });
    }
    next.theme = input.theme;
  }
  if (input?.fontSize !== undefined) {
    if (!SUPPORTED_FONT_SIZES.includes(input.fontSize)) {
      throw new EndpointError('Unsupported font size', { code: 'INVALID_FONT_SIZE' });
    }
    next.fontSize = input.fontSize;
  }
  if (input?.dailyGoal !== undefined) {
    const goal = Number(input.dailyGoal);
    if (!Number.isInteger(goal) || goal < 1 || goal > 50) {
      throw new EndpointError('Daily goal must be between 1 and 50', { code: 'INVALID_GOAL' });
    }
    next.dailyGoal = goal;
  }
  if (input?.notificationsEnabled !== undefined) {
    next.notificationsEnabled = Boolean(input.notificationsEnabled);
  }

  const [updated] = await db
    .update(userPreferences)
    .set(next)
    .where(eq(userPreferences.userId, user.id))
    .returning()
    .run();

  return { preferences: updated };
}
