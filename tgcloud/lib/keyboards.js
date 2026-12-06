export const MAIN_MENU_BUTTONS = {
  CONSTITUTION: '📚 Konstitutsiya',
  SEARCH: '🔎 Moddalarni qidirish',
  QUIZ: '🧠 Bilimlar testi',
  FAVORITES: '⭐ Sevimlilar',
  STATS: '📊 Mening statistikam',
  LEADERBOARD: '🏆 Reyting',
  MINI_APP: '📱 Mini App',
  HELP: 'ℹ️ Yordam',
};

export function buildMainReplyKeyboard() {
  // Note: Telegram Reply Keyboard `web_app` buttons launch Mini Apps with empty `initData`.
  // Keeping `📱 Mini App` as a standard reply button sends an Inline `web_app` launcher
  // which always provides full cryptographically verified `initData` + user profile & photo.
  return {
    keyboard: [
      [{ text: MAIN_MENU_BUTTONS.CONSTITUTION }, { text: MAIN_MENU_BUTTONS.SEARCH }],
      [{ text: MAIN_MENU_BUTTONS.QUIZ }, { text: MAIN_MENU_BUTTONS.FAVORITES }],
      [{ text: MAIN_MENU_BUTTONS.STATS }, { text: MAIN_MENU_BUTTONS.LEADERBOARD }],
      [{ text: MAIN_MENU_BUTTONS.MINI_APP }, { text: MAIN_MENU_BUTTONS.HELP }],
    ],
    resize_keyboard: true,
    is_persistent: true,
  };
}

export function buildMiniAppInlineButton(label = '📱 Mini Appni ochish', miniAppUrl = null, startParam = null) {
  if (miniAppUrl) {
    const url = startParam ? `${miniAppUrl.replace(/\/$/, '')}/?tgWebAppStartParam=${encodeURIComponent(startParam)}` : miniAppUrl;
    return { text: label, web_app: { url } };
  }
  const tgUrl = startParam
    ? `https://t.me/ConstitutionUzBot?startapp=${encodeURIComponent(startParam)}`
    : 'https://t.me/ConstitutionUzBot';
  return { text: label, url: tgUrl };
}

export function buildSectionsKeyboard(sections, miniAppUrl = null) {
  const rows = sections.map((s) => [
    {
      text: `${s.romanNumeral} boʻlim (${s.articlesCount} modda)`,
      callback_data: `sec:${s.sectionNumber}`,
    },
  ]);
  rows.push([
    { text: '📜 Muqaddima', callback_data: 'preamble' },
    { text: '📋 Barcha moddalar', callback_data: 'arts:1' },
  ]);
  rows.push([buildMiniAppInlineButton('📱 Mini Appda oʻqish', miniAppUrl, 'constitution')]);
  return { inline_keyboard: rows };
}

export function buildChaptersKeyboard(chapters, sectionNumber) {
  const rows = chapters.map((c) => [
    {
      text: `${c.titleUz} (${c.firstArticle}–${c.lastArticle})`,
      callback_data: `chap:${c.chapterNumber}:1`,
    },
  ]);
  rows.push([{ text: '⬅️ Boʻlimlarga qaytish', callback_data: 'secs' }]);
  if (Number(sectionNumber) === 6) {
    rows.unshift([
      { text: '154-modda', callback_data: 'art:154' },
      { text: '155-modda', callback_data: 'art:155' },
    ]);
  }
  return { inline_keyboard: rows };
}

export function buildArticlesPageKeyboard(articlesRes, backCallback = 'secs', pagePrefix = 'arts') {
  const rows = [];
  for (let i = 0; i < articlesRes.items.length; i += 3) {
    const chunk = articlesRes.items.slice(i, i + 3).map((a) => ({
      text: `${a.articleNumber}-modda`,
      callback_data: `art:${a.articleNumber}`,
    }));
    rows.push(chunk);
  }
  const nav = [];
  if (articlesRes.page > 1) {
    nav.push({ text: '⬅️ Oldingi', callback_data: `${pagePrefix}:${articlesRes.page - 1}` });
  }
  if (articlesRes.page < articlesRes.totalPages) {
    nav.push({ text: 'Keyingi ➡️', callback_data: `${pagePrefix}:${articlesRes.page + 1}` });
  }
  if (nav.length) rows.push(nav);
  rows.push([{ text: '🔙 Orqaga', callback_data: backCallback }]);
  return { inline_keyboard: rows };
}

export function buildArticleActionsKeyboard(detail, miniAppUrl = null) {
  const num = detail.article.articleNumber;
  const rows = [];

  const nav = [];
  if (detail.prevArticleNumber) {
    nav.push({ text: `⬅️ ${detail.prevArticleNumber}-modda`, callback_data: `art:${detail.prevArticleNumber}` });
  }
  if (detail.nextArticleNumber) {
    nav.push({ text: `${detail.nextArticleNumber}-modda ➡️`, callback_data: `art:${detail.nextArticleNumber}` });
  }
  if (nav.length) rows.push(nav);

  rows.push([
    {
      text: detail.isFavorite ? '💔 Sevimlilardan oʻchirish' : '⭐ Sevimlilarga qoʻshish',
      callback_data: `fav:${num}`,
    },
  ]);

  const backCb = detail.article.chapterId ? `chap:${detail.article.chapterId}:1` : `sec:${detail.article.sectionId}`;
  rows.push([
    { text: '📚 Bobga qaytish', callback_data: backCb },
    buildMiniAppInlineButton('📱 Ilovada ochish', miniAppUrl, `art_${num}`),
  ]);

  return { inline_keyboard: rows };
}

export function buildQuizMenuKeyboard(miniAppUrl = null) {
  return {
    inline_keyboard: [
      [
        { text: '🟢 Oson (5 savol)', callback_data: 'qz:new:easy:5' },
        { text: '🟡 Oʻrtacha (10 savol)', callback_data: 'qz:new:medium:10' },
      ],
      [
        { text: '🔴 Qiyin (10 savol)', callback_data: 'qz:new:hard:10' },
        { text: '⚡ Aralash (20 savol)', callback_data: 'qz:new:mixed:20' },
      ],
      [{ text: '🌟 Kunlik sinov (5 savol)', callback_data: 'qz:daily' }],
      [buildMiniAppInlineButton('📱 Testlarni Mini Appda yechish', miniAppUrl, 'quiz')],
    ],
  };
}

export function buildQuizQuestionKeyboard(attemptId, question, index, total) {
  const letters = ['A', 'B', 'C', 'D'];
  const rows = question.options.map((opt, idx) => [
    {
      text: `${letters[idx] || idx + 1}) ${opt.textUz.slice(0, 56)}`,
      callback_data: `qz:ans:${attemptId}:${question.id}:${opt.id}`,
    },
  ]);
  rows.push([
    { text: `Savol ${index + 1}/${total}`, callback_data: 'noop' },
    { text: '❌ Testni yakunlash', callback_data: `qz:fin:${attemptId}` },
  ]);
  return { inline_keyboard: rows };
}

export function buildLeaderboardKeyboard(period = 'all_time', miniAppUrl = null) {
  return {
    inline_keyboard: [
      [
        { text: period === 'all_time' ? '• Umumiy •' : 'Umumiy', callback_data: 'lb:all_time' },
        { text: period === 'weekly' ? '• Haftalik •' : 'Haftalik', callback_data: 'lb:weekly' },
        { text: period === 'daily' ? '• Bugungi •' : 'Bugungi', callback_data: 'lb:daily' },
      ],
      [buildMiniAppInlineButton('📱 Toʻliq reyting (Mini App)', miniAppUrl, 'leaderboard')],
    ],
  };
}
