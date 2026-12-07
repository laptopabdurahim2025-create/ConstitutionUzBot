import { db, EndpointError } from 'sdk';
import { eq } from 'sdk/db';
import {
  sections,
  chapters,
  articles,
  quizzes,
  questions,
  questionOptions,
  achievements,
  appSettings,
  contentSources,
  admins,
} from '../schema.js';
import {
  CONSTITUTION_METADATA,
  CONSTITUTION_PREAMBLE,
  CONSTITUTION_SECTIONS,
  CONSTITUTION_CHAPTERS,
  CONSTITUTION_ARTICLES,
} from './data/constitution.js';
import { QUIZZES_DATA, QUESTIONS_DATA } from './data/quizzes.js';
import { ACHIEVEMENTS_DATA } from './data/achievements.js';
import { ensureAdminRolesSeeded } from './permissions.js';
import { INITIAL_OWNER_TG_ID, INITIAL_MINI_APP_URL } from './owner-config.js';

let seedPromise = null;

export async function seedConstitutionData({ force = false } = {}) {
  if (!force) {
    const src = await db
      .select()
      .from(contentSources)
      .where(eq(contentSources.code, 'constitution_uz_official'))
      .get();
    const articleCount = await db.$count(articles);
    if (src && src.checksum === CONSTITUTION_METADATA.checksum && articleCount >= 155) {
      return {
        skipped: true,
        sections: 6,
        chapters: 27,
        articles: articleCount,
        checksum: src.checksum,
      };
    }
  }

  // 1. Store official Preamble & Metadata in app_settings
  await db
    .insert(appSettings)
    .values({
      key: 'constitution_preamble',
      value: CONSTITUTION_PREAMBLE,
      description: 'Official Preamble of the Constitution of the Republic of Uzbekistan (UZ/RU/EN)',
    })
    .onConflictDoUpdate({
      target: appSettings.key,
      set: { value: CONSTITUTION_PREAMBLE },
    })
    .run();

  await db
    .insert(appSettings)
    .values({
      key: 'constitution_metadata',
      value: CONSTITUTION_METADATA,
      description: 'Verified edition metadata for the Constitution of the Republic of Uzbekistan',
    })
    .onConflictDoUpdate({
      target: appSettings.key,
      set: { value: CONSTITUTION_METADATA },
    })
    .run();

  // 2. Upsert 6 Sections
  for (const s of CONSTITUTION_SECTIONS) {
    await db
      .insert(sections)
      .values({
        sectionNumber: s.sectionNumber,
        romanNumeral: s.romanNumeral,
        titleUz: s.titleUz,
        titleRu: s.titleRu,
        titleEn: s.titleEn,
        sortOrder: s.sortOrder,
        isPublished: true,
      })
      .onConflictDoUpdate({
        target: sections.sectionNumber,
        set: {
          romanNumeral: s.romanNumeral,
          titleUz: s.titleUz,
          titleRu: s.titleRu,
          titleEn: s.titleEn,
          sortOrder: s.sortOrder,
        },
      })
      .run();
  }

  // 3. Upsert 27 Chapters
  for (const c of CONSTITUTION_CHAPTERS) {
    await db
      .insert(chapters)
      .values({
        chapterNumber: c.chapterNumber,
        sectionId: c.sectionNumber,
        romanNumeral: c.romanNumeral,
        titleUz: c.titleUz,
        titleRu: c.titleRu,
        titleEn: c.titleEn,
        sortOrder: c.sortOrder,
        isPublished: true,
      })
      .onConflictDoUpdate({
        target: chapters.chapterNumber,
        set: {
          sectionId: c.sectionNumber,
          romanNumeral: c.romanNumeral,
          titleUz: c.titleUz,
          titleRu: c.titleRu,
          titleEn: c.titleEn,
          sortOrder: c.sortOrder,
        },
      })
      .run();
  }

  // 4. Upsert all 155 Articles in safe batches of 10
  const BATCH_SIZE = 10;
  for (let i = 0; i < CONSTITUTION_ARTICLES.length; i += BATCH_SIZE) {
    const batch = CONSTITUTION_ARTICLES.slice(i, i + BATCH_SIZE);
    for (const a of batch) {
      await db
        .insert(articles)
        .values({
          articleNumber: a.articleNumber,
          sectionId: a.sectionNumber,
          chapterId: a.chapterNumber,
          titleUz: a.titleUz,
          titleRu: a.titleRu,
          titleEn: a.titleEn,
          bodyUz: a.bodyUz,
          bodyRu: a.bodyRu,
          bodyEn: a.bodyEn,
          searchTextUz: a.searchTextUz,
          searchTextRu: a.searchTextRu,
          searchTextEn: a.searchTextEn,
          amendmentNote: a.amendmentNote,
          sourceUrl: a.sourceUrl,
          sourceVersion: a.sourceVersion,
          lastVerifiedAt: a.lastVerifiedAt,
          status: 'published',
        })
        .onConflictDoUpdate({
          target: articles.articleNumber,
          set: {
            sectionId: a.sectionNumber,
            chapterId: a.chapterNumber,
            titleUz: a.titleUz,
            titleRu: a.titleRu,
            titleEn: a.titleEn,
            bodyUz: a.bodyUz,
            bodyRu: a.bodyRu,
            bodyEn: a.bodyEn,
            searchTextUz: a.searchTextUz,
            searchTextRu: a.searchTextRu,
            searchTextEn: a.searchTextEn,
            amendmentNote: a.amendmentNote,
            sourceUrl: a.sourceUrl,
            sourceVersion: a.sourceVersion,
            lastVerifiedAt: a.lastVerifiedAt,
          },
        })
        .run();
    }
  }

  // 5. Record verified content source report
  const report = {
    sections: CONSTITUTION_SECTIONS.length,
    chapters: CONSTITUTION_CHAPTERS.length,
    articles: CONSTITUTION_ARTICLES.length,
    checksum: CONSTITUTION_METADATA.checksum,
    verifiedAt: new Date().toISOString(),
  };

  await db
    .insert(contentSources)
    .values({
      code: 'constitution_uz_official',
      name: 'Oʻzbekiston Respublikasi Konstitutsiyasi',
      url: CONSTITUTION_METADATA.sourceUrlUz,
      version: CONSTITUTION_METADATA.sourceVersion,
      editionDate: CONSTITUTION_METADATA.editionDate,
      articleCount: CONSTITUTION_ARTICLES.length,
      sectionCount: CONSTITUTION_SECTIONS.length,
      chapterCount: CONSTITUTION_CHAPTERS.length,
      checksum: CONSTITUTION_METADATA.checksum,
      lastVerifiedAt: CONSTITUTION_METADATA.lastVerifiedAt,
      status: 'verified',
      report,
    })
    .onConflictDoUpdate({
      target: contentSources.code,
      set: {
        version: CONSTITUTION_METADATA.sourceVersion,
        editionDate: CONSTITUTION_METADATA.editionDate,
        articleCount: CONSTITUTION_ARTICLES.length,
        sectionCount: CONSTITUTION_SECTIONS.length,
        chapterCount: CONSTITUTION_CHAPTERS.length,
        checksum: CONSTITUTION_METADATA.checksum,
        lastVerifiedAt: CONSTITUTION_METADATA.lastVerifiedAt,
        status: 'verified',
        report,
      },
    })
    .run();

  return {
    skipped: false,
    ...report,
  };
}

const QUIZ_SEED_VERSION = 'v2_balanced_options';

export async function seedQuizzesAndAchievements({ force = false } = {}) {
  const existingQCount = await db.$count(questions);
  const quizVerRow = await db.select().from(appSettings).where(eq(appSettings.key, 'quizzes_seed_version')).get();
  if (!force && quizVerRow?.value?.version === QUIZ_SEED_VERSION && existingQCount >= QUESTIONS_DATA.length) {
    const existingQuizCount = await db.$count(quizzes);
    const existingAchCount = await db.$count(achievements);
    if (existingQuizCount >= QUIZZES_DATA.length && existingAchCount >= ACHIEVEMENTS_DATA.length) {
      return;
    }
  }

  await ensureAdminRolesSeeded();

  for (const ach of ACHIEVEMENTS_DATA) {
    await db
      .insert(achievements)
      .values(ach)
      .onConflictDoUpdate({
        target: achievements.code,
        set: {
          iconName: ach.iconName,
          titleUz: ach.titleUz,
          titleRu: ach.titleRu,
          titleEn: ach.titleEn,
          descriptionUz: ach.descriptionUz,
          descriptionRu: ach.descriptionRu,
          descriptionEn: ach.descriptionEn,
          pointsReward: ach.pointsReward,
          criteriaType: ach.criteriaType,
          criteriaValue: ach.criteriaValue,
        },
      })
      .run();
  }

  const quizIdBySlug = new Map();

  for (const qz of QUIZZES_DATA) {
    await db
      .insert(quizzes)
      .values({ ...qz, isPublished: true })
      .onConflictDoUpdate({
        target: quizzes.slug,
        set: {
          category: qz.category,
          difficulty: qz.difficulty,
          titleUz: qz.titleUz,
          titleRu: qz.titleRu,
          titleEn: qz.titleEn,
          descriptionUz: qz.descriptionUz,
          descriptionRu: qz.descriptionRu,
          descriptionEn: qz.descriptionEn,
          questionCount: qz.questionCount,
          timeLimitSeconds: qz.timeLimitSeconds,
          isDaily: qz.isDaily,
        },
      })
      .run();
    const row = await db.select().from(quizzes).where(eq(quizzes.slug, qz.slug)).get();
    if (row) quizIdBySlug.set(qz.slug, row.id);
  }

  if (force || existingQCount === 0 || quizVerRow?.value?.version !== QUIZ_SEED_VERSION) {
    for (const q of QUESTIONS_DATA) {
      const existing = await db.select().from(questions).where(eq(questions.promptUz, q.promptUz)).get();
      if (existing) {
        await db
          .update(questions)
          .set({
            difficulty: q.difficulty,
            promptRu: q.promptRu,
            promptEn: q.promptEn,
            explanationUz: q.explanationUz,
            explanationRu: q.explanationRu,
            explanationEn: q.explanationEn,
            updatedAt: new Date(),
          })
          .where(eq(questions.id, existing.id))
          .run();

        const existingOpts = await db
          .select()
          .from(questionOptions)
          .where(eq(questionOptions.questionId, existing.id))
          .all();

        for (let idx = 0; idx < q.options.length; idx++) {
          const opt = q.options[idx];
          const row = existingOpts.find((o) => o.optionIndex === idx);
          if (row) {
            await db
              .update(questionOptions)
              .set({
                textUz: opt.uz,
                textRu: opt.ru,
                textEn: opt.en,
                isCorrect: Boolean(opt.correct),
              })
              .where(eq(questionOptions.id, row.id))
              .run();
          } else {
            await db
              .insert(questionOptions)
              .values({
                questionId: existing.id,
                optionIndex: idx,
                textUz: opt.uz,
                textRu: opt.ru,
                textEn: opt.en,
                isCorrect: Boolean(opt.correct),
              })
              .run();
          }
        }
        continue;
      }
      const [insertedQ] = await db
        .insert(questions)
        .values({
          quizId: quizIdBySlug.get(q.quizSlug) ?? null,
          sectionId: q.sectionId,
          articleNumber: q.articleNumber,
          difficulty: q.difficulty,
          promptUz: q.promptUz,
          promptRu: q.promptRu,
          promptEn: q.promptEn,
          explanationUz: q.explanationUz,
          explanationRu: q.explanationRu,
          explanationEn: q.explanationEn,
          sourceArticleRef: `${q.articleNumber}-modda`,
          isPublished: true,
        })
        .returning({ id: questions.id })
        .run();

      const optionRows = q.options.map((opt, idx) => ({
        questionId: insertedQ.id,
        optionIndex: idx,
        textUz: opt.uz,
        textRu: opt.ru,
        textEn: opt.en,
        isCorrect: Boolean(opt.correct),
      }));
      await db.insert(questionOptions).values(optionRows).run();
    }

    await db
      .insert(appSettings)
      .values({
        key: 'quizzes_seed_version',
        value: { version: QUIZ_SEED_VERSION, updatedAt: new Date().toISOString() },
        description: 'Quiz bank seed version marker',
      })
      .onConflictDoUpdate({
        target: appSettings.key,
        set: { value: { version: QUIZ_SEED_VERSION, updatedAt: new Date().toISOString() } },
      })
      .run();
  }
}

export async function ensureCoreSeeded() {
  if (!seedPromise) {
    seedPromise = (async () => {
      try {
        await seedConstitutionData();
        await seedQuizzesAndAchievements();
        if (INITIAL_OWNER_TG_ID) {
          const existingOwner = await db.select().from(admins).where(eq(admins.roleCode, 'owner')).get();
          if (!existingOwner) {
            await bootstrapOwner(INITIAL_OWNER_TG_ID);
          }
        }
        if (INITIAL_MINI_APP_URL) {
          await db
            .insert(appSettings)
            .values({
              key: 'mini_app_url',
              value: { url: INITIAL_MINI_APP_URL },
              description: 'Deployed Telegram Mini App HTTPS URL',
            })
            .onConflictDoNothing({ target: appSettings.key })
            .run();
        }
      } catch (err) {
        seedPromise = null;
        throw err;
      }
    })();
  }
  return seedPromise;
}

export async function bootstrapOwner(ownerTgId) {
  const tgIdNum = Number(ownerTgId);
  if (!Number.isInteger(tgIdNum) || tgIdNum <= 0) {
    throw new EndpointError('Valid positive numeric Telegram ID required for owner bootstrap', {
      code: 'INVALID_OWNER_ID',
    });
  }
  await ensureAdminRolesSeeded();
  const existingOwner = await db.select().from(admins).where(eq(admins.roleCode, 'owner')).get();
  if (existingOwner) {
    throw new EndpointError('Owner is already configured and protected', {
      code: 'OWNER_ALREADY_EXISTS',
    });
  }

  await db
    .insert(admins)
    .values({
      tgId: tgIdNum,
      roleCode: 'owner',
      grantedByTgId: tgIdNum,
      note: 'Initial protected owner bootstrapped',
      isActive: true,
      isProtectedOwner: true,
    })
    .onConflictDoUpdate({
      target: admins.tgId,
      set: {
        roleCode: 'owner',
        isActive: true,
        isProtectedOwner: true,
      },
    })
    .run();

  await db
    .insert(appSettings)
    .values({
      key: 'owner_bootstrapped',
      value: { bootstrapped: true, ownerTgId: tgIdNum, at: new Date().toISOString() },
      description: 'Protected initial owner bootstrap lock',
      updatedByTgId: tgIdNum,
    })
    .onConflictDoUpdate({
      target: appSettings.key,
      set: {
        value: { bootstrapped: true, ownerTgId: tgIdNum, at: new Date().toISOString() },
        updatedByTgId: tgIdNum,
      },
    })
    .run();

  return { ok: true, ownerTgId: tgIdNum, roleCode: 'owner' };
}
