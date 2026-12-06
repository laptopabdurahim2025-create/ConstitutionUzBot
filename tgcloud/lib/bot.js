import { api, db, InputFile } from 'sdk';
import { eq } from 'sdk/db';
import { appSettings, users } from '../schema.js';
import { escapeHtml } from './validation.js';
import {
  formatArticleChunks,
  formatSearchResultsHtml,
  formatUserStatsHtml,
  formatLeaderboardHtml,
} from './formatters.js';
import {
  buildArticleActionsKeyboard,
  buildArticlesPageKeyboard,
  buildLeaderboardKeyboard,
  buildMainReplyKeyboard,
  buildMiniAppInlineButton,
  buildQuizQuestionKeyboard,
} from './keyboards.js';
import { getArticleByNumber, getConstitutionOverview, searchArticles } from './articles.js';
import {
  answerSingleQuestion,
  getLeaderboard,
  getUserStatistics,
  loadQuestionsForClient,
  startQuizAttempt,
  submitQuizAttempt,
} from './quiz-engine.js';

export async function getMiniAppUrl() {
  const row = await db.select().from(appSettings).where(eq(appSettings.key, 'mini_app_url')).get();
  const url = row?.value?.url;
  return typeof url === 'string' && url.startsWith('https://') ? url : null;
}

export async function answerCallback(callbackQueryId, text = undefined, showAlert = false) {
  try {
    await api.answerCallbackQuery({
      callback_query_id: callbackQueryId,
      ...(text ? { text: String(text).slice(0, 190) } : {}),
      ...(showAlert ? { show_alert: true } : {}),
    });
  } catch (err) {
    console.warn('answerCallbackQuery warning:', err?.message || err);
  }
}

export async function editOrSend(chatId, messageId, text, replyMarkup = undefined) {
  const payload = {
    chat_id: chatId,
    text,
    parse_mode: 'HTML',
    ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
  };
  if (messageId) {
    try {
      return await api.editMessageText({
        message_id: messageId,
        ...payload,
      });
    } catch (err) {
      if (err?.code === 400 && String(err?.description || '').includes('message is not modified')) {
        return null;
      }
      // Fallback to sending a new message if original message cannot be edited
    }
  }
  return await api.sendMessage(payload);
}

export async function setBotState(userId, state) {
  await db
    .update(users)
    .set({ botState: state, updatedAt: new Date() })
    .where(eq(users.id, userId))
    .run();
}

export async function sendArticleToChat(chatId, articleNumber, userId, { editMessageId = null } = {}) {
  const miniAppUrl = await getMiniAppUrl();
  const detail = await getArticleByNumber(articleNumber, { userId, recordRead: true });
  const chunks = formatArticleChunks(detail);
  const keyboard = buildArticleActionsKeyboard(detail, miniAppUrl);

  if (chunks.length === 1) {
    await editOrSend(chatId, editMessageId, chunks[0], keyboard);
  } else {
    for (let i = 0; i < chunks.length; i++) {
      const isLast = i === chunks.length - 1;
      await api.sendMessage({
        chat_id: chatId,
        text: chunks[i],
        parse_mode: 'HTML',
        ...(isLast ? { reply_markup: keyboard } : {}),
      });
    }
  }
  return detail;
}

export async function sendSearchToChat(chatId, query, page, userId, { editMessageId = null } = {}) {
  const res = await searchArticles({ query, page, pageSize: 6, userId });
  const text = formatSearchResultsHtml(res);

  if (!res.items.length) {
    await editOrSend(chatId, editMessageId, text);
    return res;
  }

  const rows = [];
  for (let i = 0; i < res.items.length; i += 2) {
    rows.push(
      res.items.slice(i, i + 2).map((item) => ({
        text: `📜 ${item.titleUz}`,
        callback_data: `art:${item.articleNumber}`,
      })),
    );
  }
  const nav = [];
  if (res.page > 1) nav.push({ text: '⬅️ Oldingi', callback_data: `srch:${res.page - 1}:${res.query.slice(0, 32)}` });
  if (res.page < res.totalPages) {
    nav.push({ text: 'Keyingi ➡️', callback_data: `srch:${res.page + 1}:${res.query.slice(0, 32)}` });
  }
  if (nav.length) rows.push(nav);

  await editOrSend(chatId, editMessageId, text, { inline_keyboard: rows });
  return res;
}

export async function startAndSendBotQuiz(chatId, userId, { difficulty = 'mixed', count = 5, mode = 'standard' } = {}) {
  const started = await startQuizAttempt(userId, { difficulty, count, mode });
  const q = started.questions[0];
  if (!q) {
    await api.sendMessage({ chat_id: chatId, text: 'Savollar topilmadi.' });
    return;
  }
  await setBotState(userId, {
    mode: 'quiz',
    attemptId: started.attempt.id,
    questionIndex: 0,
    questionIds: started.questions.map((x) => x.id),
  });

  const msg = formatQuizQuestionHtml(q, 0, started.questions.length);
  const kb = buildQuizQuestionKeyboard(started.attempt.id, q, 0, started.questions.length);
  await api.sendMessage({ chat_id: chatId, text: msg, parse_mode: 'HTML', reply_markup: kb });
}

export function formatQuizQuestionHtml(q, index, total) {
  const letters = ['A', 'B', 'C', 'D'];
  const lines = [
    `🧠 <b>Savol ${index + 1} / ${total}</b>  <i>(${escapeHtml(q.difficulty)})</i>`,
    ``,
    `<b>${escapeHtml(q.promptUz)}</b>`,
    ``,
  ];
  q.options.forEach((o, i) => {
    lines.push(`<b>${letters[i] || i + 1})</b> ${escapeHtml(o.textUz)}`);
  });
  return lines.join('\n');
}

export async function handleBotQuizAnswer(chatId, messageId, user, attemptId, questionId, optionId) {
  const res = await answerSingleQuestion(user.id, { attemptId, questionId, selectedOptionId: optionId });
  const feedback = res.isCorrect
    ? `✅ <b>Toʻgʻri javob!</b>`
    : `❌ <b>Notoʻgʻri javob.</b>`;
  const explanation = `${feedback}\n\n💡 <i>${escapeHtml(res.explanationUz)}</i>${res.articleNumber ? `\n📜 Manba: ${res.articleNumber}-modda` : ''}`;

  const state = user.botState || {};
  const qIds = Array.isArray(state.questionIds) ? state.questionIds : [];
  const currentIdx = qIds.indexOf(Number(questionId));
  const nextIdx = currentIdx + 1;

  if (currentIdx !== -1 && nextIdx < qIds.length) {
    const [nextQ] = await loadQuestionsForClient([qIds[nextIdx]]);
    await setBotState(user.id, { ...state, questionIndex: nextIdx });
    await editOrSend(chatId, messageId, explanation);
    if (nextQ) {
      await api.sendMessage({
        chat_id: chatId,
        text: formatQuizQuestionHtml(nextQ, nextIdx, qIds.length),
        parse_mode: 'HTML',
        reply_markup: buildQuizQuestionKeyboard(attemptId, nextQ, nextIdx, qIds.length),
      });
    }
  } else {
    await editOrSend(chatId, messageId, explanation);
    const finalized = await submitQuizAttempt(user.id, { attemptId });
    await setBotState(user.id, null);
    const miniAppUrl = await getMiniAppUrl();
    const summary = [
      `🏁 <b>Test yakunlandi!</b>`,
      ``,
      `✅ Toʻgʻri javoblar: <b>${finalized.attempt.correctCount} / ${finalized.attempt.totalQuestions}</b>`,
      `📊 Natija: <b>${finalized.attempt.scorePct}%</b>`,
      `⭐ Qoʻshilgan ball: <b>+${finalized.attempt.pointsEarned}</b>`,
    ].join('\n');
    await api.sendMessage({
      chat_id: chatId,
      text: summary,
      parse_mode: 'HTML',
      reply_markup: {
        inline_keyboard: [
          [{ text: '🔄 Yana test ishlash', callback_data: 'qz:menu' }],
          [buildMiniAppInlineButton('📱 Batafsil tahlil (Mini App)', miniAppUrl, 'quiz')],
        ],
      },
    });
  }
}

export async function sendStatsAndProfile(chatId, user) {
  const stats = await getUserStatistics(user.id);
  const miniAppUrl = await getMiniAppUrl();
  await api.sendMessage({
    chat_id: chatId,
    text: formatUserStatsHtml(user, stats),
    parse_mode: 'HTML',
    reply_markup: {
      inline_keyboard: [[buildMiniAppInlineButton('📱 Toʻliq profil (Mini App)', miniAppUrl, 'profile')]],
    },
  });
}

export async function sendLeaderboardToChat(chatId, userId, period = 'all_time', editMessageId = null) {
  const lb = await getLeaderboard({ period, page: 1, pageSize: 15, currentUserId: userId });
  const miniAppUrl = await getMiniAppUrl();
  await editOrSend(chatId, editMessageId, formatLeaderboardHtml(lb), buildLeaderboardKeyboard(period, miniAppUrl));
}

export async function sendConstitutionDocumentText(chatId) {
  const overview = await getConstitutionOverview();
  const preamble = overview.preamble?.bodyUz || '';
  const text = [
    `OʻZBEKISTON RESPUBLIKASI KONSTITUTSIYASI`,
    `Manba: https://lex.uz/docs/-6445145`,
    `Nashr: ${overview.metadata?.sourceVersion || ''}`,
    ``,
    `MUQADDIMA`,
    preamble,
    ``,
    `Barcha 155 ta moddani toʻliq oʻqish uchun /articles buyrugʻidan yoki Mini App ilovasidan foydalaning.`,
  ].join('\n');

  const bytes = new TextEncoder().encode(text);
  await api.sendDocument({
    chat_id: chatId,
    document: new InputFile(bytes, 'Konstitutsiya_OZ_Muqaddima.txt', { type: 'text/plain; charset=utf-8' }),
    caption: '📄 Oʻzbekiston Respublikasi Konstitutsiyasi (Muqaddima va rasmiy manba maʼlumotnomasi).',
  });
}

export async function checkBotRateLimit(user) {
  // Simple anti-flood guard: ensure user isn't blocked and keep interaction smooth
  if (user.status === 'blocked') {
    return false;
  }
  return true;
}

export async function sendMainMenu(chatId, text = 'Asosiy menyu:') {
  await api.sendMessage({
    chat_id: chatId,
    text,
    parse_mode: 'HTML',
    reply_markup: buildMainReplyKeyboard(),
  });
}

export async function syncBotMenuButton() {
  const miniAppUrl = await getMiniAppUrl();
  if (!miniAppUrl) return { updated: false };
  await api.setChatMenuButton({
    menu_button: {
      type: 'web_app',
      text: 'Mini App',
      web_app: { url: miniAppUrl },
    },
  });
  return { updated: true, url: miniAppUrl };
}

export async function sendArticlesBrowser(chatId, _page = 1, editMessageId = null, articlesData) {
  const kb = buildArticlesPageKeyboard(articlesData, 'secs', 'arts');
  await editOrSend(
    chatId,
    editMessageId,
    `📋 <b>Konstitutsiya moddalari</b> (sahifa ${articlesData.page}/${articlesData.totalPages}, jami ${articlesData.total} ta):`,
    kb,
  );
}
