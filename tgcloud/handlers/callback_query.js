import { api } from 'sdk';
import { ensureCoreSeeded } from '../lib/seed.js';
import { upsertTelegramUser } from '../lib/users.js';
import {
  getConstitutionOverview,
  listArticles,
  listChapters,
  listSections,
  toggleFavorite,
} from '../lib/articles.js';
import { submitQuizAttempt } from '../lib/quiz-engine.js';
import {
  answerCallback,
  checkBotRateLimit,
  editOrSend,
  getMiniAppUrl,
  handleBotQuizAnswer,
  sendArticleToChat,
  sendArticlesBrowser,
  sendLeaderboardToChat,
  sendSearchToChat,
  setBotState,
  startAndSendBotQuiz,
} from '../lib/bot.js';
import {
  buildArticlesPageKeyboard,
  buildChaptersKeyboard,
  buildQuizMenuKeyboard,
  buildSectionsKeyboard,
} from '../lib/keyboards.js';
import { chunkTelegramHtml } from '../lib/formatters.js';

export default async function (callbackQuery) {
  if (!callbackQuery || !callbackQuery.from) return;
  const cbId = callbackQuery.id;
  const data = String(callbackQuery.data || '');
  const chatId = callbackQuery.message?.chat?.id;
  const messageId = callbackQuery.message?.message_id;

  if (!chatId) {
    await answerCallback(cbId);
    return;
  }

  try {
    await ensureCoreSeeded();
    const { user } = await upsertTelegramUser(callbackQuery.from, {
      markBotStarted: true,
      enforceNotBlocked: false,
    });

    if (!(await checkBotRateLimit(user))) {
      await answerCallback(cbId, 'Kirish cheklangan.', true);
      return;
    }

    if (data === 'noop') {
      await answerCallback(cbId);
      return;
    }

    const miniAppUrl = await getMiniAppUrl();

    // Preamble
    if (data === 'preamble') {
      await answerCallback(cbId);
      const overview = await getConstitutionOverview();
      const paras = String(overview.preamble?.bodyUz || '').split(/\n{2,}/).filter(Boolean);
      const chunks = chunkTelegramHtml('📜 <b>Oʻzbekiston Respublikasi Konstitutsiyasi — Muqaddima</b>', paras, '🔗 Manba: lex.uz/docs/-6445145');
      await editOrSend(chatId, messageId, chunks[0], {
        inline_keyboard: [[{ text: '⬅️ Boʻlimlarga qaytish', callback_data: 'secs' }]],
      });
      return;
    }

    // Sections list
    if (data === 'secs') {
      await answerCallback(cbId);
      const secs = await listSections();
      await editOrSend(
        chatId,
        messageId,
        '📚 <b>Oʻzbekiston Respublikasi Konstitutsiyasi</b>\n\nBoʻlimni tanlang:',
        buildSectionsKeyboard(secs, miniAppUrl),
      );
      return;
    }

    // Chapters in section: sec:<sectionNumber>
    if (data.startsWith('sec:')) {
      const secNum = Number(data.slice(4));
      if (!Number.isInteger(secNum) || secNum < 1 || secNum > 6) {
        await answerCallback(cbId, 'Notoʻgʻri boʻlim raqami.', true);
        return;
      }
      await answerCallback(cbId);
      const chaps = await listChapters({ sectionNumber: secNum });
      const secs = await listSections();
      const sec = secs.find((s) => s.sectionNumber === secNum);
      await editOrSend(
        chatId,
        messageId,
        `📖 <b>${sec ? sec.titleUz : `${secNum}-boʻlim`}</b>\n\nBob yoki moddani tanlang:`,
        buildChaptersKeyboard(chaps, secNum),
      );
      return;
    }

    // Articles in chapter: chap:<chapterNum>:<page>
    if (data.startsWith('chap:')) {
      const parts = data.split(':');
      const chapNum = Number(parts[1]);
      const page = Number(parts[2] || 1);
      if (!Number.isInteger(chapNum) || chapNum < 1 || chapNum > 27) {
        await answerCallback(cbId, 'Notoʻgʻri bob raqami.', true);
        return;
      }
      await answerCallback(cbId);
      const res = await listArticles({ chapterId: chapNum, page: Math.max(1, page), pageSize: 15 });
      const chaps = await listChapters();
      const ch = chaps.find((c) => c.chapterNumber === chapNum);
      await editOrSend(
        chatId,
        messageId,
        `📑 <b>${ch ? ch.titleUz : `${chapNum}-bob`}</b>\n\nModdani tanlang:`,
        buildArticlesPageKeyboard(res, ch ? `sec:${ch.sectionId}` : 'secs', `chap:${chapNum}`),
      );
      return;
    }

    // All articles pagination: arts:<page>
    if (data.startsWith('arts:')) {
      const page = Math.max(1, Number(data.slice(5)) || 1);
      await answerCallback(cbId);
      const arts = await listArticles({ page, pageSize: 18 });
      await sendArticlesBrowser(chatId, page, messageId, arts);
      return;
    }

    // Open article: art:<num>
    if (data.startsWith('art:')) {
      const num = Number(data.slice(4));
      if (!Number.isInteger(num) || num < 1 || num > 155) {
        await answerCallback(cbId, 'Modda topilmadi.', true);
        return;
      }
      await answerCallback(cbId);
      await sendArticleToChat(chatId, num, user.id, { editMessageId: messageId });
      return;
    }

    // Toggle favorite: fav:<num>
    if (data.startsWith('fav:')) {
      const num = Number(data.slice(4));
      if (!Number.isInteger(num) || num < 1 || num > 155) {
        await answerCallback(cbId, 'Notoʻgʻri modda.', true);
        return;
      }
      const res = await toggleFavorite(user.id, num);
      await answerCallback(cbId, res.isFavorite ? '⭐ Sevimlilarga qoʻshildi' : '💔 Sevimlilardan olib tashlandi');
      await sendArticleToChat(chatId, num, user.id, { editMessageId: messageId });
      return;
    }

    // Search pagination: srch:<page>:<query>
    if (data.startsWith('srch:')) {
      const rest = data.slice(5);
      const colonIdx = rest.indexOf(':');
      const page = Math.max(1, Number(rest.slice(0, colonIdx)) || 1);
      const query = rest.slice(colonIdx + 1);
      await answerCallback(cbId);
      await sendSearchToChat(chatId, query, page, user.id, { editMessageId: messageId });
      return;
    }

    // Quiz menu & actions
    if (data === 'qz:menu') {
      await answerCallback(cbId);
      await editOrSend(
        chatId,
        messageId,
        '🧠 <b>Bilimlar testi</b>\nDarajani tanlang:',
        buildQuizMenuKeyboard(miniAppUrl),
      );
      return;
    }

    if (data === 'qz:daily') {
      await answerCallback(cbId);
      try {
        await startAndSendBotQuiz(chatId, user.id, { mode: 'daily', count: 5 });
      } catch (e) {
        if (e?.parameters?.code === 'DAILY_ALREADY_COMPLETED') {
          await api.sendMessage({
            chat_id: chatId,
            text: '🌟 Siz bugungi kunlik sinovni allaqachon yakunlagansiz! Ertaga yana urinib koʻring yoki oddiy test ishlang.',
            reply_markup: buildQuizMenuKeyboard(miniAppUrl),
          });
          return;
        }
        throw e;
      }
      return;
    }

    if (data.startsWith('qz:new:')) {
      const [, , diff, countStr] = data.split(':');
      await answerCallback(cbId);
      await startAndSendBotQuiz(chatId, user.id, {
        difficulty: diff || 'mixed',
        count: Number(countStr) || 5,
        mode: 'standard',
      });
      return;
    }

    if (data.startsWith('qz:ans:')) {
      const parts = data.split(':');
      const attemptId = Number(parts[2]);
      const questionId = Number(parts[3]);
      const optionId = Number(parts[4]);
      if (!attemptId || !questionId || !optionId) {
        await answerCallback(cbId, 'Notoʻgʻri test javobi.', true);
        return;
      }
      await answerCallback(cbId);
      await handleBotQuizAnswer(chatId, messageId, user, attemptId, questionId, optionId);
      return;
    }

    if (data.startsWith('qz:fin:')) {
      const attemptId = Number(data.slice(7));
      await answerCallback(cbId, 'Test yakunlandi');
      try {
        const finalized = await submitQuizAttempt(user.id, { attemptId });
        await setBotState(user.id, null);
        await editOrSend(
          chatId,
          messageId,
          `🏁 <b>Test yakunlandi!</b>\nNatija: <b>${finalized.attempt.correctCount}/${finalized.attempt.totalQuestions}</b> (${finalized.attempt.scorePct}%)\nBall: <b>+${finalized.attempt.pointsEarned}</b>`,
          buildQuizMenuKeyboard(miniAppUrl),
        );
      } catch {
        await setBotState(user.id, null);
      }
      return;
    }

    // Leaderboard tabs: lb:<period>
    if (data.startsWith('lb:')) {
      const period = data.slice(3);
      if (!['all_time', 'weekly', 'daily'].includes(period)) {
        await answerCallback(cbId, 'Notoʻgʻri filtr.', true);
        return;
      }
      await answerCallback(cbId);
      await sendLeaderboardToChat(chatId, user.id, period, messageId);
      return;
    }

    await answerCallback(cbId, 'Nomaʼlum amal.', false);
  } catch (err) {
    console.error('callback_query error:', err);
    await answerCallback(cbId, 'Xatolik yuz berdi. Qayta urinib koʻring.', true);
  }
}
