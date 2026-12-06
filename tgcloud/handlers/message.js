import { api } from 'sdk';
import { ensureCoreSeeded } from '../lib/seed.js';
import { upsertTelegramUser } from '../lib/users.js';
import { getConstitutionOverview, listArticles, listFavorites, listSections } from '../lib/articles.js';
import {
  formatAboutHtml,
  formatHelpHtml,
  formatWelcomeHtml,
} from '../lib/formatters.js';
import {
  buildMainReplyKeyboard,
  buildMiniAppInlineButton,
  buildQuizMenuKeyboard,
  buildSectionsKeyboard,
  MAIN_MENU_BUTTONS,
} from '../lib/keyboards.js';
import {
  checkBotRateLimit,
  getMiniAppUrl,
  sendArticleToChat,
  sendArticlesBrowser,
  sendConstitutionDocumentText,
  sendLeaderboardToChat,
  sendSearchToChat,
  sendStatsAndProfile,
  setBotState,
  startAndSendBotQuiz,
} from '../lib/bot.js';
import { escapeHtml } from '../lib/validation.js';

export default async function (message) {
  if (!message || !message.chat || !message.from) return;
  const chatId = message.chat.id;
  if (message.from.is_bot) return;

  await ensureCoreSeeded();
  const { user } = await upsertTelegramUser(message.from, {
    markBotStarted: true,
    enforceNotBlocked: false,
  });

  if (!(await checkBotRateLimit(user))) {
    await api.sendMessage({
      chat_id: chatId,
      text: '⛔ Sizning platformadan foydalanish huquqingiz vaqtincha cheklangan.',
    });
    return;
  }

  const miniAppUrl = await getMiniAppUrl();
  const rawText = String(message.text || '').trim();
  const [cmdPart, ...restParts] = rawText.split(/\s+/);
  const cmd = cmdPart.toLowerCase().split('@')[0];
  const arg = restParts.join(' ').trim();

  try {
    // /start and deep links
    if (cmd === '/start') {
      await setBotState(user.id, null);
      const overview = await getConstitutionOverview();
      await api.sendMessage({
        chat_id: chatId,
        text: formatWelcomeHtml(user, overview),
        parse_mode: 'HTML',
        reply_markup: buildMainReplyKeyboard(),
      });

      if (!arg) {
        await api.sendMessage({
          chat_id: chatId,
          text: '📱 <b>Constitution UZ Mini App</b> — toʻliq konstitutsiyaviy platforma:',
          parse_mode: 'HTML',
          reply_markup: {
            inline_keyboard: [[buildMiniAppInlineButton('📱 Mini Appni ochish', miniAppUrl, 'home')]],
          },
        });
      }

      if (arg) {
        const artMatch = arg.match(/^art_(\d{1,3})$/);
        if (artMatch) {
          const num = Number(artMatch[1]);
          if (num >= 1 && num <= 155) {
            await sendArticleToChat(chatId, num, user.id);
            return;
          }
        }
        if (arg === 'daily' || arg === 'quiz_daily') {
          await startAndSendBotQuiz(chatId, user.id, { mode: 'daily', count: 5 });
          return;
        }
        if (arg === 'quiz') {
          await api.sendMessage({
            chat_id: chatId,
            text: '🧠 <b>Bilimlar testi</b>\nQaysi darajada sinov topshirmoqchisiz?',
            parse_mode: 'HTML',
            reply_markup: buildQuizMenuKeyboard(miniAppUrl),
          });
          return;
        }
      }
      return;
    }

    if (cmd === '/menu') {
      await setBotState(user.id, null);
      await api.sendMessage({
        chat_id: chatId,
        text: '📌 Asosiy menyu yangilandi. Kerakli boʻlimni tanlang:',
        reply_markup: buildMainReplyKeyboard(),
      });
      return;
    }

    if (cmd === '/help' || rawText === MAIN_MENU_BUTTONS.HELP) {
      await setBotState(user.id, null);
      await api.sendMessage({
        chat_id: chatId,
        text: formatHelpHtml(),
        parse_mode: 'HTML',
        reply_markup: {
          inline_keyboard: [[buildMiniAppInlineButton('📱 Mini App yordam boʻlimi', miniAppUrl, 'help')]],
        },
      });
      return;
    }

    if (cmd === '/about') {
      const overview = await getConstitutionOverview();
      await api.sendMessage({
        chat_id: chatId,
        text: formatAboutHtml(overview.metadata),
        parse_mode: 'HTML',
        reply_markup: {
          inline_keyboard: [[buildMiniAppInlineButton('📱 Ilovani ochish', miniAppUrl, 'about')]],
        },
      });
      return;
    }

    if (cmd === '/doc') {
      await sendConstitutionDocumentText(chatId);
      return;
    }

    if (cmd === '/constitution' || rawText === MAIN_MENU_BUTTONS.CONSTITUTION) {
      await setBotState(user.id, null);
      const secs = await listSections();
      await api.sendMessage({
        chat_id: chatId,
        text: '📚 <b>Oʻzbekiston Respublikasi Konstitutsiyasi</b>\n\nOʻqish uchun boʻlimni tanlang:',
        parse_mode: 'HTML',
        reply_markup: buildSectionsKeyboard(secs, miniAppUrl),
      });
      return;
    }

    if (cmd === '/articles') {
      await setBotState(user.id, null);
      const arts = await listArticles({ page: 1, pageSize: 18 });
      await sendArticlesBrowser(chatId, 1, null, arts);
      return;
    }

    if (cmd === '/search' || rawText === MAIN_MENU_BUTTONS.SEARCH) {
      if (cmd === '/search' && arg) {
        await setBotState(user.id, null);
        await sendSearchToChat(chatId, arg, 1, user.id);
        return;
      }
      await setBotState(user.id, { mode: 'awaiting_search' });
      await api.sendMessage({
        chat_id: chatId,
        text: '🔎 <b>Moddalarni qidirish</b>\n\nQidirmoqchi boʻlgan soʻzingizni yoki modda raqamini yozing (masalan: <code>15</code>, <code>taʼlim</code>, <code>sud</code>):',
        parse_mode: 'HTML',
      });
      return;
    }

    if (cmd === '/quiz' || rawText === MAIN_MENU_BUTTONS.QUIZ) {
      await setBotState(user.id, null);
      await api.sendMessage({
        chat_id: chatId,
        text: '🧠 <b>Bilimlar testi</b>\nKonstitutsiya boʻyicha bilimingizni sinab koʻring. Darajani tanlang:',
        parse_mode: 'HTML',
        reply_markup: buildQuizMenuKeyboard(miniAppUrl),
      });
      return;
    }

    if (cmd === '/favorites' || rawText === MAIN_MENU_BUTTONS.FAVORITES) {
      await setBotState(user.id, null);
      const favs = await listFavorites(user.id, { page: 1, pageSize: 15 });
      if (!favs.items.length) {
        await api.sendMessage({
          chat_id: chatId,
          text: '⭐ Sizda hozircha sevimli moddalar yoʻq.\n\nIstalgan moddani ochib, «⭐ Sevimlilarga qoʻshish» tugmasini bosing.',
        });
        return;
      }
      const rows = favs.items.map((item) => [
        {
          text: `⭐ ${item.titleUz} — ${item.bodyUz.slice(0, 36)}...`,
          callback_data: `art:${item.articleNumber}`,
        },
      ]);
      await api.sendMessage({
        chat_id: chatId,
        text: `⭐ <b>Sevimli moddalaringiz</b> (${favs.total} ta):`,
        parse_mode: 'HTML',
        reply_markup: { inline_keyboard: rows },
      });
      return;
    }

    if (cmd === '/profile' || cmd === '/stats' || rawText === MAIN_MENU_BUTTONS.STATS) {
      await setBotState(user.id, null);
      await sendStatsAndProfile(chatId, user);
      return;
    }

    if (cmd === '/leaderboard' || rawText === MAIN_MENU_BUTTONS.LEADERBOARD) {
      await setBotState(user.id, null);
      await sendLeaderboardToChat(chatId, user.id, 'all_time');
      return;
    }

    if (rawText === MAIN_MENU_BUTTONS.MINI_APP) {
      await api.sendMessage({
        chat_id: chatId,
        text: '📱 <b>Constitution UZ Mini App</b>\n\nBarcha 155 ta modda, qidiruv, statistika, yutuqlar, testlar va maʼmuriyat paneli ilovada:',
        parse_mode: 'HTML',
        reply_markup: {
          inline_keyboard: [[buildMiniAppInlineButton('📱 Mini Appni ochish', miniAppUrl, 'home')]],
        },
      });
      return;
    }

    // Direct article number shortcut (e.g. "29" or "29-modda")
    const numShortcut = rawText.match(/^(\d{1,3})(?:-modda)?$/i);
    if (numShortcut) {
      const artNum = Number(numShortcut[1]);
      if (artNum >= 1 && artNum <= 155) {
        await setBotState(user.id, null);
        await sendArticleToChat(chatId, artNum, user.id);
        return;
      }
      await api.sendMessage({
        chat_id: chatId,
        text: '⚠️ Konstitutsiya 1 dan 155 gacha boʻlgan moddalardan iborat. Iltimos, toʻgʻri modda raqamini kiriting.',
      });
      return;
    }

    // Interactive search state or free-text fallback search
    if (rawText.length >= 2 && !rawText.startsWith('/')) {
      if (user.botState?.mode === 'awaiting_search') {
        await setBotState(user.id, null);
      }
      await sendSearchToChat(chatId, rawText, 1, user.id);
      return;
    }

    await api.sendMessage({
      chat_id: chatId,
      text: `❓ Nomaʼlum buyruq: <code>${escapeHtml(rawText)}</code>\n\nYordam uchun /help ni bosing.`,
      parse_mode: 'HTML',
    });
  } catch (err) {
    console.error('message handler error:', err);
    await api.sendMessage({
      chat_id: chatId,
      text: '⚠️ Soʻrovni bajarishda xatolik yuz berdi. Iltimos, birozdan soʻng qayta urinib koʻring yoki /menu ni bosing.',
    });
  }
}
