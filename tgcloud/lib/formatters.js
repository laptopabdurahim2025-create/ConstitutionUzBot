import { escapeHtml } from './validation.js';

export function formatWelcomeHtml(user, overview) {
  const name = escapeHtml(user.firstName || 'Doʻst');
  return [
    `<b>Assalomu alaykum, ${name}!</b>`,
    ``,
    `🇺🇿 <b>Constitution UZ</b> — Oʻzbekiston Respublikasi Konstitutsiyasini oʻrganish, moddalarni qidirish va bilimlarni sinash uchun rasmiy raqamli platforma.`,
    ``,
    `📜 <b>Konstitutsiya tarkibi:</b>`,
    `• Muqaddima`,
    `• <b>${overview.counts.sections}</b> boʻlim`,
    `• <b>${overview.counts.chapters}</b> bob`,
    `• <b>${overview.counts.articles}</b> ta rasmiy modda`,
    ``,
    `<i>Manba: lex.uz/docs/-6445145 (25.07.2026-yil tahriri)</i>`,
    ``,
    `Quyidagi menyudan kerakli boʻlimni tanlang yoki toʻgʻridan-toʻgʻri modda raqamini yozing (masalan: <code>15</code> yoki <code>ta'lim</code>):`,
  ].join('\n');
}

export function formatHelpHtml() {
  return [
    `ℹ️ <b>Yordam va buyruqlar roʻyxati</b>`,
    ``,
    `<b>Asosiy buyruqlar:</b>`,
    `/start — Botni ishga tushirish va asosiy menyu`,
    `/menu — Bosh menyuni ochish`,
    `/constitution — Konstitutsiya boʻlimlari va Muqaddima`,
    `/articles — Moddalar roʻyxatini koʻrish`,
    `/search — Kalit soʻz yoki raqam orqali qidiruv`,
    `/quiz — Bilimlar testini boshlash`,
    `/favorites — Saqlangan sevimli moddalar`,
    `/profile — Mening profilim`,
    `/stats — Shaxsiy oʻqish va test statistikam`,
    `/leaderboard — Eng faol foydalanuvchilar reytingi`,
    `/about — Loyiha va rasmiy manbalar haqida`,
    `/help — Ushbu yordam oynasi`,
    ``,
    `<b>Tezkor usullar:</b>`,
    `• Istalgan xabarga shunchaki raqam yozing (masalan: <code>29</code>) — shu modda darhol chiqadi.`,
    `• Istalgan chatda <code>@ConstitutionUzBot 15</code> deb yozib, moddalarni inline tarzda ulashing.`,
  ].join('\n');
}

export function formatAboutHtml(meta) {
  return [
    `⚖️ <b>Constitution UZ Platformasi</b>`,
    ``,
    `Oʻzbekiston Respublikasi Konstitutsiyasini qulay oʻqish, tezkor izlash va interaktiv testlar orqali oʻzlashtirish uchun yaratilgan Telegram ekotizimi.`,
    ``,
    `<b>Rasmiy huquqiy manbalar:</b>`,
    `• Oʻzbekcha (lotin): lex.uz/docs/-6445145`,
    `• Русский: lex.uz/docs/6445147`,
    `• English: constitution.gov.uz/en`,
    `• Nashr: ${escapeHtml(meta?.sourceVersion || '30.04.2023 (25.07.2026 tahriri)')}`,
    ``,
    `<b>Muallif / Egasi:</b> Abduraxmonov Abdurahim`,
    `<b>Bot:</b> @ConstitutionUzBot`,
  ].join('\n');
}

export function chunkTelegramHtml(header, paragraphs, footer = '', maxLen = 3800) {
  const chunks = [];
  let current = header ? `${header}\n\n` : '';

  for (const p of paragraphs) {
    const escaped = escapeHtml(p);
    if (current.length + escaped.length + 2 > maxLen) {
      if (current.trim()) chunks.push(current.trim());
      current = '';
    }
    if (escaped.length > maxLen) {
      // Split unusually long single paragraph by sentences
      let rest = escaped;
      while (rest.length > maxLen) {
        const cut = rest.lastIndexOf(' ', maxLen);
        const idx = cut > 500 ? cut : maxLen;
        chunks.push(rest.slice(0, idx).trim());
        rest = rest.slice(idx).trim();
      }
      current = rest ? `${rest}\n\n` : '';
    } else {
      current += `${escaped}\n\n`;
    }
  }

  if (footer) {
    if (current.length + footer.length + 2 > maxLen) {
      if (current.trim()) chunks.push(current.trim());
      chunks.push(footer);
    } else {
      current += footer;
      chunks.push(current.trim());
    }
  } else if (current.trim()) {
    chunks.push(current.trim());
  }

  return chunks;
}

export function formatArticleChunks(detail) {
  const { article, section, chapter } = detail;
  const headerLines = [`📜 <b>${escapeHtml(article.titleUz)}</b>`];
  if (section) headerLines.push(`<i>${escapeHtml(section.titleUz)}</i>`);
  if (chapter) headerLines.push(`<i>${escapeHtml(chapter.titleUz)}</i>`);
  const header = headerLines.join('\n');

  const paragraphs = String(article.bodyUz || '')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const footerParts = [];
  if (article.amendmentNote) {
    footerParts.push(`📌 <i>${escapeHtml(article.amendmentNote)}</i>`);
  }
  footerParts.push(`🔗 <i>Manba: lex.uz/docs/-6445145</i>`);
  const footer = footerParts.join('\n');

  return chunkTelegramHtml(header, paragraphs, footer);
}

export function formatSearchResultsHtml(res) {
  if (!res.items.length) {
    return `🔎 <b>“${escapeHtml(res.query)}”</b> soʻrovi boʻyicha moddalar topilmadi.\n\nBoshqa kalit soʻz yoki 1 dan 155 gacha boʻlgan modda raqamini kiriting.`;
  }
  const lines = [
    `🔎 <b>Qidiruv natijalari: “${escapeHtml(res.query)}”</b>`,
    `Topildi: <b>${res.total}</b> ta modda (sahifa ${res.page}/${res.totalPages})`,
    ``,
  ];
  for (const item of res.items) {
    const snippet = escapeHtml(item.bodyUz.replace(/\s+/g, ' ').slice(0, 120));
    lines.push(`• <b>${escapeHtml(item.titleUz)}</b> — ${snippet}...`);
  }
  return lines.join('\n');
}

export function formatUserStatsHtml(user, stats) {
  return [
    `📊 <b>Shaxsiy statistika — ${escapeHtml(user.firstName)}</b>`,
    ``,
    `⭐ Umumiy ball: <b>${stats.totalPoints}</b>`,
    `📖 Oʻqilgan moddalar: <b>${stats.articlesReadCount} / ${stats.totalArticles}</b> (${stats.readingProgressPct}%)`,
    `🧠 Yakunlangan testlar: <b>${stats.quizzesCompletedCount}</b>`,
    `🎯 Oʻrtacha aniqlik: <b>${stats.quizStats.avgScore}%</b> (Eng yaxshi: ${stats.quizStats.bestScore}%)`,
    `🔥 Kunlik intizom (streak): <b>${stats.streakDays} kun</b>`,
    `❤️ Sevimlilar: <b>${stats.favoritesCount}</b> ta`,
    `🔖 Xatchoʻplar: <b>${stats.bookmarksCount}</b> ta`,
    `🏅 Yutuqlar: <b>${stats.unlockedAchievementsCount} / ${stats.totalAchievementsCount}</b>`,
  ].join('\n');
}

export function formatLeaderboardHtml(lb) {
  const periodTitle =
    lb.period === 'daily' ? 'Bugungi reyting' : lb.period === 'weekly' ? 'Haftalik reyting' : 'Umumiy reyting';
  const lines = [`🏆 <b>${periodTitle}</b>`, ``];
  if (!lb.items.length) {
    lines.push('Hozircha reyting jadvali boʻsh. Test ishlab birinchi oʻrinni egallang!');
  } else {
    for (const row of lb.items.slice(0, 15)) {
      const medal = row.rank === 1 ? '🥇' : row.rank === 2 ? '🥈' : row.rank === 3 ? '🥉' : `${row.rank}.`;
      const name = escapeHtml(row.firstName || 'Foydalanuvchi');
      const meTag = row.isMe ? ' <i>(Siz)</i>' : '';
      lines.push(`${medal} <b>${name}</b>${meTag} — <b>${row.points}</b> ball (${row.quizzesCompletedCount} test)`);
    }
  }
  if (lb.myRank) {
    lines.push(``);
    lines.push(`📍 Sizning oʻrningiz: <b>#${lb.myRank.rank}</b> (${lb.myRank.points} ball)`);
  }
  return lines.join('\n');
}
