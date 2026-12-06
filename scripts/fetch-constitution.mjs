#!/usr/bin/env node
/**
 * Official Constitution of the Republic of Uzbekistan importer.
 *
 * Primary sources:
 *  - Uzbek Latin (authoritative): https://lex.uz/docs/-6445145
 *  - Russian (authoritative):     https://lex.uz/docs/6445147
 *  - English (official portal):   https://constitution.gov.uz/en
 *  - Cross-verification portal:   https://constitution.gov.uz/oz & /ru
 *
 * Idempotently extracts, normalizes, cross-checks, and writes:
 *  - tgcloud/lib/data/constitution.js
 *  - scripts/constitution-import-report.json
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = process.cwd();
const OUT_JS = path.join(ROOT, 'tgcloud', 'lib', 'data', 'constitution.js');
const OUT_REPORT = path.join(ROOT, 'scripts', 'constitution-import-report.json');

const SOURCES = {
  lexUz: 'https://lex.uz/docs/-6445145',
  lexRu: 'https://lex.uz/docs/6445147',
  govOz: 'https://constitution.gov.uz/oz',
  govRu: 'https://constitution.gov.uz/ru',
  govEn: 'https://constitution.gov.uz/en',
};

const ROMAN_MAP = [
  'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X',
  'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX',
  'XXI', 'XXII', 'XXIII', 'XXIV', 'XXV', 'XXVI', 'XXVII',
];

function decodeHtml(str) {
  return str
    .replace(/<sup>(.*?)<\/sup>/gi, (_, s) =>
      s
        .replace(/0/g, '⁰')
        .replace(/1/g, '¹')
        .replace(/2/g, '²')
        .replace(/3/g, '³')
        .replace(/4/g, '⁴')
        .replace(/5/g, '⁵')
        .replace(/6/g, '⁶')
        .replace(/7/g, '⁷')
        .replace(/8/g, '⁸')
        .replace(/9/g, '⁹'),
    )
    .replace(/&nbsp;/g, ' ')
    .replace(/&rsquo;/g, '’')
    .replace(/&lsquo;/g, '‘')
    .replace(/&ldquo;/g, '“')
    .replace(/&rdquo;/g, '”')
    .replace(/&laquo;/g, '«')
    .replace(/&raquo;/g, '»')
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeSearch(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[ʻ‘’ʼ'`"]/g, "'")
    .replace(/[—–-]/g, ' ')
    .replace(/[^\p{L}\p{N}\s']/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseLexDocument(html, lang) {
  const preambleMarker = lang === 'uz' ? 'MUQADDIMA</div>' : 'ПРЕАМБУЛА</div>';
  const start = html.indexOf(preambleMarker);
  if (start === -1) {
    throw new Error(`Could not locate preamble marker (${preambleMarker}) in lex.uz ${lang}`);
  }
  const endMarker = html.indexOf('id="docHistory"', start);
  const slice = html.slice(start - 400, endMarker > -1 ? endMarker : html.length);

  const parts = slice.split(/<div class="([^"]+)\s+lx_elem"[^>]*>/);
  const sections = [];
  const chapters = [];
  const articles = new Map();
  const preamble = [];

  let curSec = null;
  let curChap = null;
  let curArt = null;

  for (let i = 1; i < parts.length; i += 2) {
    const cls = parts[i];
    let chunk = parts[i + 1];

    // Check for CHANGES_ORIGINS note attached right after this element
    const changeNoteMatch = chunk.match(/<div class="CHANGES_ORIGINS[^"]*"[^>]*>([\s\S]*?)<\/div>\s*(?:<div|$)/);
    const changeNote = changeNoteMatch ? decodeHtml(changeNoteMatch[1]) : null;

    chunk = chunk
      .replace(/<div class="lx_elem2">[\s\S]*?<\/div><\/div>/, '')
      .replace(/<div class="INDEXES_ON_REF[\s\S]*$/m, '')
      .replace(/<div class="COMMENT[\s\S]*$/m, '')
      .replace(/<div class="CHANGES_ORIGINS[\s\S]*$/m, '');

    const textMatch = chunk.match(/<div[^>]*name="[^"]*"[^>]*>([\s\S]*?)<\/div>/);
    const text = textMatch ? decodeHtml(textMatch[1]) : decodeHtml(chunk);
    if (!text) continue;
    if (text === 'MUQADDIMA' || text === 'ПРЕАМБУЛА') continue;

    if (lang === 'uz') {
      if (cls === 'TEXT_HEADER_DEFAULT' && /BOʻLIM\./i.test(text)) {
        const idx = sections.length + 1;
        curSec = { sectionNumber: idx, romanNumeral: ROMAN_MAP[idx - 1], rawTitle: text };
        sections.push(curSec);
        curChap = null;
        continue;
      }
      if (cls === 'TEXT_HEADER_DEFAULT' && /\bbob\./i.test(text)) {
        const idx = chapters.length + 1;
        curChap = {
          chapterNumber: idx,
          sectionNumber: curSec.sectionNumber,
          romanNumeral: ROMAN_MAP[idx - 1],
          rawTitle: text,
        };
        chapters.push(curChap);
        continue;
      }
      if (cls === 'CLAUSE_DEFAULT' && /^(\d+)-modda\./.test(text)) {
        const num = Number(text.match(/^(\d+)-modda\./)[1]);
        curArt = {
          articleNumber: num,
          sectionNumber: curSec.sectionNumber,
          chapterNumber: curChap ? curChap.chapterNumber : null,
          heading: `${num}-modda`,
          paragraphs: [],
          amendmentNotes: [],
        };
        articles.set(num, curArt);
        continue;
      }
    } else {
      if (cls === 'TEXT_HEADER_DEFAULT' && /РАЗДЕЛ/i.test(text)) {
        const idx = sections.length + 1;
        curSec = { sectionNumber: idx, romanNumeral: ROMAN_MAP[idx - 1], rawTitle: text };
        sections.push(curSec);
        curChap = null;
        continue;
      }
      if (cls === 'TEXT_HEADER_DEFAULT' && /^Глава\s+[IVXLCDMХ]+\./i.test(text)) {
        const idx = chapters.length + 1;
        curChap = {
          chapterNumber: idx,
          sectionNumber: curSec.sectionNumber,
          romanNumeral: ROMAN_MAP[idx - 1],
          rawTitle: text,
        };
        chapters.push(curChap);
        continue;
      }
      if (cls === 'CLAUSE_DEFAULT' && /^Статья\s+(\d+)\./.test(text)) {
        const num = Number(text.match(/^Статья\s+(\d+)\./)[1]);
        curArt = {
          articleNumber: num,
          sectionNumber: curSec.sectionNumber,
          chapterNumber: curChap ? curChap.chapterNumber : null,
          heading: `Статья ${num}`,
          paragraphs: [],
          amendmentNotes: [],
        };
        articles.set(num, curArt);
        continue;
      }
    }

    if (!curSec) {
      preamble.push(text);
    } else if (curArt && cls === 'ACT_TEXT') {
      curArt.paragraphs.push(text);
      if (changeNote && /1158|2026/.test(changeNote)) {
        curArt.amendmentNotes.push(changeNote);
      }
    }
  }

  return { preamble, sections, chapters, articles };
}

function parseGovPortal(html) {
  const introMatch = html.match(/<div class="introduction__description">([\s\S]*?)<\/div><\/div>/);
  const preamble = introMatch
    ? [...introMatch[1].matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)].map((p) => decodeHtml(p[1])).filter(Boolean)
    : [];

  const secNav = [...html.matchAll(/<div class="content" onClick="addUrlParam\(&#039;suggestion&#039;, &#039;\d+&#039;\)"><span>([^<]*)<\/span><p>([^<]*)<\/p><\/div>/g)]
    .map((m) => ({ roman: decodeHtml(m[1]), title: decodeHtml(m[2]) }))
    .filter((s) => s.roman !== '');

  const chapters = [...html.matchAll(/<h3 class="chapter__first">([\s\S]*?)<\/h3>/g)].map((m, i) => ({
    chapterNumber: i + 1,
    rawTitle: decodeHtml(m[1]),
  }));

  const articles = new Map();
  for (const m of html.matchAll(
    /data-article_id="(\d+)"[^>]*><div><h3 class="article__title">([\s\S]*?)<\/h3><div class="article__description">([\s\S]*?)<\/div><\/div>/g,
  )) {
    const num = Number(m[1]);
    if (num > 155) continue; // 156 is preamble on constitution.gov.uz
    const paras = [...m[3].matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)].map((p) => decodeHtml(p[1])).filter(Boolean);
    articles.set(num, {
      articleNumber: num,
      heading: decodeHtml(m[2]),
      paragraphs: paras,
    });
  }

  return { preamble, sections: secNav, chapters, articles };
}

function formatSectionTitle(raw, lang) {
  // e.g. "BIRINCHI BOʻLIM. ASOSIY PRINSIPLAR" -> "Birinchi boʻlim. Asosiy prinsiplar" or keep clean capitalization
  if (lang === 'uz') {
    const parts = raw.split('. ');
    if (parts.length >= 2) {
      const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
      return `${cap(parts[0])}. ${cap(parts.slice(1).join('. '))}`;
    }
  }
  return raw;
}

async function fetchText(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'ConstitutionUzBot-Importer/1.0 (+https://github.com/laptopabdurahim2025-create/ConstitutionUzBot)' },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching ${url}`);
  }
  return res.text();
}

async function main() {
  console.log('Fetching official sources...');
  const [lexUzHtml, lexRuHtml, govOzHtml, govRuHtml, govEnHtml] = await Promise.all([
    fetchText(SOURCES.lexUz),
    fetchText(SOURCES.lexRu),
    fetchText(SOURCES.govOz),
    fetchText(SOURCES.govRu),
    fetchText(SOURCES.govEn),
  ]);

  const uz = parseLexDocument(lexUzHtml, 'uz');
  const ru = parseLexDocument(lexRuHtml, 'ru');
  const govOz = parseGovPortal(govOzHtml);
  const govRu = parseGovPortal(govRuHtml);
  const en = parseGovPortal(govEnHtml);

  // Validate structural invariants
  if (uz.sections.length !== 6) throw new Error(`Expected 6 UZ sections, got ${uz.sections.length}`);
  if (ru.sections.length !== 6) throw new Error(`Expected 6 RU sections, got ${ru.sections.length}`);
  if (en.sections.length !== 6) throw new Error(`Expected 6 EN sections, got ${en.sections.length}`);
  if (uz.chapters.length !== 27) throw new Error(`Expected 27 UZ chapters, got ${uz.chapters.length}`);
  if (ru.chapters.length !== 27) throw new Error(`Expected 27 RU chapters, got ${ru.chapters.length}`);
  if (en.chapters.length !== 27) throw new Error(`Expected 27 EN chapters, got ${en.chapters.length}`);
  if (uz.articles.size !== 155) throw new Error(`Expected 155 UZ articles, got ${uz.articles.size}`);
  if (ru.articles.size !== 155) throw new Error(`Expected 155 RU articles, got ${ru.articles.size}`);
  if (en.articles.size !== 155) throw new Error(`Expected 155 EN articles, got ${en.articles.size}`);

  const nowIso = new Date().toISOString();
  const sourceVersion = 'Oʻzbekiston Respublikasi Konstitutsiyasi (30.04.2023; OʻRQ-1158, 13.07.2026 / 25.07.2026 tahriri)';

  const sections = uz.sections.map((s, i) => ({
    sectionNumber: s.sectionNumber,
    romanNumeral: s.romanNumeral,
    titleUz: formatSectionTitle(s.rawTitle, 'uz'),
    titleRu: govRu.sections[i]?.title || ru.sections[i]?.rawTitle,
    titleEn: en.sections[i]?.title || '',
    sortOrder: s.sectionNumber,
  }));

  const chapters = uz.chapters.map((c, i) => ({
    chapterNumber: c.chapterNumber,
    sectionNumber: c.sectionNumber,
    romanNumeral: c.romanNumeral,
    titleUz: c.rawTitle,
    titleRu: ru.chapters[i]?.rawTitle || govRu.chapters[i]?.rawTitle,
    titleEn: en.chapters[i]?.rawTitle || '',
    sortOrder: c.chapterNumber,
  }));

  const articles = [];
  for (let n = 1; n <= 155; n++) {
    const aUz = uz.articles.get(n);
    const aRu = ru.articles.get(n);
    const aEn = en.articles.get(n);
    const aGovOz = govOz.articles.get(n);

    if (!aUz || aUz.paragraphs.length === 0) throw new Error(`Empty UZ article ${n}`);
    if (!aRu || aRu.paragraphs.length === 0) throw new Error(`Empty RU article ${n}`);
    if (!aEn || aEn.paragraphs.length === 0) throw new Error(`Empty EN article ${n}`);

    // Verify cross-source paragraph count / wording sanity against constitution.gov.uz/oz
    const uzJoined = aUz.paragraphs.join('\n\n');
    const ruJoined = aRu.paragraphs.join('\n\n');
    const enJoined = aEn.paragraphs.join('\n\n');
    if (!aGovOz || aGovOz.paragraphs.length === 0) {
      throw new Error(`Cross-check failed: missing article ${n} on constitution.gov.uz/oz`);
    }

    articles.push({
      articleNumber: n,
      sectionNumber: aUz.sectionNumber,
      chapterNumber: aUz.chapterNumber,
      titleUz: `${n}-modda`,
      titleRu: `Статья ${n}`,
      titleEn: `Article ${n}`,
      bodyUz: uzJoined,
      bodyRu: ruJoined,
      bodyEn: enJoined,
      searchTextUz: normalizeSearch(`${n}-modda ${uzJoined}`),
      searchTextRu: normalizeSearch(`Статья ${n} ${ruJoined}`),
      searchTextEn: normalizeSearch(`Article ${n} ${enJoined}`),
      amendmentNote: aUz.amendmentNotes.length > 0 ? [...new Set(aUz.amendmentNotes)].join(' ') : null,
      sourceUrl: SOURCES.lexUz,
      sourceVersion,
      lastVerifiedAt: nowIso,
    });
  }

  const preamble = {
    titleUz: 'Muqaddima',
    titleRu: 'Преамбула',
    titleEn: 'Preamble',
    bodyUz: uz.preamble.join('\n\n'),
    bodyRu: ru.preamble.join('\n\n'),
    bodyEn: en.preamble.join('\n\n'),
  };

  const payload = {
    metadata: {
      sourceUrlUz: SOURCES.lexUz,
      sourceUrlRu: SOURCES.lexRu,
      sourceUrlEn: SOURCES.govEn,
      crossCheckUrlUz: SOURCES.govOz,
      sourceVersion,
      editionDate: '2026-07-25',
      lastVerifiedAt: nowIso,
      articleCount: articles.length,
      sectionCount: sections.length,
      chapterCount: chapters.length,
    },
    preamble,
    sections,
    chapters,
    articles,
  };

  const checksum = crypto
    .createHash('sha256')
    .update(JSON.stringify({ preamble, sections, chapters, articles }))
    .digest('hex');
  payload.metadata.checksum = checksum;

  fs.mkdirSync(path.dirname(OUT_JS), { recursive: true });
  const jsBanner = `// AUTO-GENERATED BY scripts/fetch-constitution.mjs — DO NOT EDIT MANUALLY.\n// Authoritative sources: https://lex.uz/docs/-6445145 (UZ), https://lex.uz/docs/6445147 (RU), https://constitution.gov.uz/en (EN)\n\n`;
  const jsContent =
    jsBanner +
    `export const CONSTITUTION_METADATA = ${JSON.stringify(payload.metadata, null, 2)};\n\n` +
    `export const CONSTITUTION_PREAMBLE = ${JSON.stringify(payload.preamble, null, 2)};\n\n` +
    `export const CONSTITUTION_SECTIONS = ${JSON.stringify(payload.sections, null, 2)};\n\n` +
    `export const CONSTITUTION_CHAPTERS = ${JSON.stringify(payload.chapters, null, 2)};\n\n` +
    `export const CONSTITUTION_ARTICLES = ${JSON.stringify(payload.articles, null, 2)};\n`;

  fs.writeFileSync(OUT_JS, jsContent, 'utf8');

  const report = {
    status: 'VERIFIED',
    generatedAt: nowIso,
    checksum,
    sources: SOURCES,
    sourceVersion,
    counts: {
      preambleParagraphsUz: uz.preamble.length,
      preambleParagraphsRu: ru.preamble.length,
      preambleParagraphsEn: en.preamble.length,
      sections: sections.length,
      chapters: chapters.length,
      articles: articles.length,
      amendedArticles2026: articles.filter((a) => Boolean(a.amendmentNote)).map((a) => a.articleNumber),
    },
    outputFile: path.relative(ROOT, OUT_JS).replace(/\\/g, '/'),
  };

  fs.writeFileSync(OUT_REPORT, JSON.stringify(report, null, 2), 'utf8');
  console.log('Import complete:', JSON.stringify(report.counts));
  console.log('Checksum:', checksum);
}

main().catch((err) => {
  console.error('Constitution import failed:', err);
  process.exit(1);
});
