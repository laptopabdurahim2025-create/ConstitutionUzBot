import { api } from 'sdk';
import { ensureCoreSeeded } from '../lib/seed.js';
import { listArticles, searchArticles } from '../lib/articles.js';
import { escapeHtml } from '../lib/validation.js';

export default async function (inlineQuery) {
  if (!inlineQuery || !inlineQuery.id) return;
  try {
    await ensureCoreSeeded();
    const query = String(inlineQuery.query || '').trim();
    const items = query
      ? (await searchArticles({ query, page: 1, pageSize: 15 })).items
      : (await listArticles({ page: 1, pageSize: 10 })).items;

    const results = items.map((art) => {
      const snippet = art.bodyUz.replace(/\s+/g, ' ').slice(0, 140);
      const bodyPreview = escapeHtml(art.bodyUz.slice(0, 3500));
      return {
        type: 'article',
        id: `art_${art.articleNumber}`,
        title: `📜 ${art.titleUz}`,
        description: `${snippet}...`,
        input_message_content: {
          message_text: `📜 <b>Oʻzbekiston Respublikasi Konstitutsiyasi — ${escapeHtml(art.titleUz)}</b>\n\n${bodyPreview}\n\n🔗 <i>Manba: lex.uz/docs/-6445145 | @ConstitutionUzBot</i>`,
          parse_mode: 'HTML',
        },
      };
    });

    await api.answerInlineQuery({
      inline_query_id: inlineQuery.id,
      results,
      cache_time: 60,
      is_personal: false,
    });
  } catch (err) {
    console.error('inline_query error:', err);
  }
}
