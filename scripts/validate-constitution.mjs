#!/usr/bin/env node
/**
 * Validates the extracted Constitution dataset in tgcloud/lib/data/constitution.js
 * for structural, referential, and content completeness.
 */

import {
  CONSTITUTION_METADATA,
  CONSTITUTION_PREAMBLE,
  CONSTITUTION_SECTIONS,
  CONSTITUTION_CHAPTERS,
  CONSTITUTION_ARTICLES,
} from '../tgcloud/lib/data/constitution.js';

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`VALIDATION FAILED: ${msg}`);
  }
}

assert(CONSTITUTION_PREAMBLE.bodyUz.length > 200, 'Preamble UZ body is missing or too short');
assert(CONSTITUTION_PREAMBLE.bodyRu.length > 200, 'Preamble RU body is missing or too short');
assert(CONSTITUTION_PREAMBLE.bodyEn.length > 200, 'Preamble EN body is missing or too short');

assert(CONSTITUTION_SECTIONS.length === 6, `Expected 6 sections, got ${CONSTITUTION_SECTIONS.length}`);
for (let i = 1; i <= 6; i++) {
  const sec = CONSTITUTION_SECTIONS.find((s) => s.sectionNumber === i);
  assert(sec, `Missing section ${i}`);
  assert(sec.titleUz && sec.titleRu && sec.titleEn, `Missing section ${i} localized title`);
}

assert(CONSTITUTION_CHAPTERS.length === 27, `Expected 27 chapters, got ${CONSTITUTION_CHAPTERS.length}`);
const sectionSet = new Set(CONSTITUTION_SECTIONS.map((s) => s.sectionNumber));
for (let i = 1; i <= 27; i++) {
  const ch = CONSTITUTION_CHAPTERS.find((c) => c.chapterNumber === i);
  assert(ch, `Missing chapter ${i}`);
  assert(sectionSet.has(ch.sectionNumber), `Chapter ${i} references invalid section ${ch.sectionNumber}`);
  assert(ch.titleUz && ch.titleRu && ch.titleEn, `Missing chapter ${i} localized title`);
}

assert(CONSTITUTION_ARTICLES.length === 155, `Expected 155 articles, got ${CONSTITUTION_ARTICLES.length}`);
const seenNums = new Set();
const chapterMap = new Map(CONSTITUTION_CHAPTERS.map((c) => [c.chapterNumber, c]));

for (let i = 1; i <= 155; i++) {
  const art = CONSTITUTION_ARTICLES.find((a) => a.articleNumber === i);
  assert(art, `Missing article ${i}`);
  assert(!seenNums.has(art.articleNumber), `Duplicate article ${i}`);
  seenNums.add(art.articleNumber);
  assert(sectionSet.has(art.sectionNumber), `Article ${i} has invalid sectionNumber ${art.sectionNumber}`);
  if (art.sectionNumber === 6) {
    assert(art.chapterNumber === null, `Section 6 article ${i} should have chapterNumber null`);
  } else {
    const ch = chapterMap.get(art.chapterNumber);
    assert(ch, `Article ${i} has invalid chapterNumber ${art.chapterNumber}`);
    assert(ch.sectionNumber === art.sectionNumber, `Article ${i} chapter/section mismatch`);
  }
  assert(art.bodyUz.trim().length > 20, `Article ${i} bodyUz is empty`);
  assert(art.bodyRu.trim().length > 20, `Article ${i} bodyRu is empty`);
  assert(art.bodyEn.trim().length > 20, `Article ${i} bodyEn is empty`);
  assert(art.searchTextUz.length > 10, `Article ${i} searchTextUz missing`);
  assert(art.sourceUrl && art.sourceVersion && art.lastVerifiedAt, `Article ${i} source metadata missing`);
}

// Verify July 2026 amendments are present (OʻRQ-1158)
const art15 = CONSTITUTION_ARTICLES.find((a) => a.articleNumber === 15);
assert(art15.bodyUz.includes('maxsus huquqiy rejim'), 'Article 15 missing 2026 special legal regime text');
const art109 = CONSTITUTION_ARTICLES.find((a) => a.articleNumber === 109);
assert(art109.bodyUz.includes('24¹)'), 'Article 109 missing 2026 clause 24¹');
const art131 = CONSTITUTION_ARTICLES.find((a) => a.articleNumber === 131);
assert(art131.bodyUz.includes('ixtisoslashgan sudlar'), 'Article 131 missing 2026 specialized courts clause');
const art134 = CONSTITUTION_ARTICLES.find((a) => a.articleNumber === 134);
assert(art134.bodyUz.includes('maxsus huquqiy rejim'), 'Article 134 missing 2026 amendment');
const art151 = CONSTITUTION_ARTICLES.find((a) => a.articleNumber === 151);
assert(art151.bodyUz.includes('maxsus huquqiy rejim'), 'Article 151 missing 2026 amendment');

console.log('CONSTITUTION DATASET VALIDATION PASSED:', {
  sections: CONSTITUTION_SECTIONS.length,
  chapters: CONSTITUTION_CHAPTERS.length,
  articles: CONSTITUTION_ARTICLES.length,
  version: CONSTITUTION_METADATA.sourceVersion,
  checksum: CONSTITUTION_METADATA.checksum,
});
