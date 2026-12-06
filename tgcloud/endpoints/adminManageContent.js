import { db, EndpointError } from 'sdk';
import { eq, asc, desc } from 'sdk/db';
import {
  sections,
  chapters,
  articles,
  articleVersions,
  quizzes,
  questions,
  questionOptions,
  appSettings,
} from '../schema.js';
import { ensureCoreSeeded } from '../lib/seed.js';
import { upsertTelegramUser } from '../lib/users.js';
import { requireAdminPermission } from '../lib/permissions.js';
import { logAudit } from '../lib/audit.js';
import { assertNonEmptyString, assertPositiveInt, normalizeSearchText } from '../lib/validation.js';

export default async function (input, ctx) {
  await ensureCoreSeeded();
  await upsertTelegramUser(ctx.initData.user);

  const entity = input?.entity;
  const action = input?.action;

  // ---------------- SETTINGS ----------------
  if (entity === 'setting' && action === 'set_mini_app_url') {
    const actor = await requireAdminPermission(ctx.initData.user.id, 'settings.manage');
    const url = assertNonEmptyString(input?.url, 'url', { min: 10, max: 300 });
    if (!url.startsWith('https://')) {
      throw new EndpointError('Mini App URL must start with https://', { code: 'INVALID_URL' });
    }
    await db
      .insert(appSettings)
      .values({ key: 'mini_app_url', value: { url }, updatedByTgId: actor.tgId, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: appSettings.key,
        set: { value: { url }, updatedByTgId: actor.tgId, updatedAt: new Date() },
      })
      .run();

    await logAudit({
      actorTgId: actor.tgId,
      actorRole: actor.roleCode,
      action: 'setting.mini_app_url',
      targetEntity: 'app_settings',
      targetId: 'mini_app_url',
      metadata: { url },
    });
    return { url };
  }

  // ---------------- SECTIONS ----------------
  if (entity === 'section') {
    if (action === 'list') {
      await requireAdminPermission(ctx.initData.user.id, 'content.view');
      return { items: await db.select().from(sections).orderBy(asc(sections.sortOrder)).all() };
    }
    if (action === 'save') {
      const actor = await requireAdminPermission(ctx.initData.user.id, 'content.edit');
      const sectionNumber = assertPositiveInt(input?.sectionNumber, 'sectionNumber', { min: 1, max: 20 });
      const titleUz = assertNonEmptyString(input?.titleUz, 'titleUz', { max: 300 });
      const titleRu = assertNonEmptyString(input?.titleRu || titleUz, 'titleRu', { max: 300 });
      const titleEn = assertNonEmptyString(input?.titleEn || titleUz, 'titleEn', { max: 300 });
      const romanNumeral = assertNonEmptyString(input?.romanNumeral || String(sectionNumber), 'romanNumeral', { max: 10 });
      const isPublished = input?.isPublished !== false;

      const [saved] = await db
        .insert(sections)
        .values({
          sectionNumber,
          romanNumeral,
          titleUz,
          titleRu,
          titleEn,
          descriptionUz: input?.descriptionUz ?? null,
          descriptionRu: input?.descriptionRu ?? null,
          descriptionEn: input?.descriptionEn ?? null,
          sortOrder: Number(input?.sortOrder ?? sectionNumber),
          isPublished,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: sections.sectionNumber,
          set: {
            romanNumeral,
            titleUz,
            titleRu,
            titleEn,
            descriptionUz: input?.descriptionUz ?? null,
            descriptionRu: input?.descriptionRu ?? null,
            descriptionEn: input?.descriptionEn ?? null,
            isPublished,
            updatedAt: new Date(),
          },
        })
        .returning()
        .run();

      await logAudit({
        actorTgId: actor.tgId,
        actorRole: actor.roleCode,
        action: 'section.save',
        targetEntity: 'section',
        targetId: sectionNumber,
      });
      return { section: saved };
    }
    if (action === 'delete') {
      const actor = await requireAdminPermission(ctx.initData.user.id, 'content.delete');
      const sectionNumber = assertPositiveInt(input?.sectionNumber, 'sectionNumber');
      const hasChapters = await db.$count(chapters, eq(chapters.sectionId, sectionNumber));
      if (hasChapters > 0) {
        throw new EndpointError('Cannot delete section while chapters reference it', { code: 'HAS_CHILDREN' });
      }
      await db.delete(sections).where(eq(sections.sectionNumber, sectionNumber)).run();
      await logAudit({
        actorTgId: actor.tgId,
        actorRole: actor.roleCode,
        action: 'section.delete',
        targetEntity: 'section',
        targetId: sectionNumber,
      });
      return { deleted: true };
    }
  }

  // ---------------- CHAPTERS ----------------
  if (entity === 'chapter') {
    if (action === 'list') {
      await requireAdminPermission(ctx.initData.user.id, 'content.view');
      return { items: await db.select().from(chapters).orderBy(asc(chapters.sortOrder)).all() };
    }
    if (action === 'save') {
      const actor = await requireAdminPermission(ctx.initData.user.id, 'content.edit');
      const chapterNumber = assertPositiveInt(input?.chapterNumber, 'chapterNumber', { min: 1, max: 100 });
      const sectionId = assertPositiveInt(input?.sectionId, 'sectionId', { min: 1, max: 20 });
      const titleUz = assertNonEmptyString(input?.titleUz, 'titleUz', { max: 300 });
      const titleRu = assertNonEmptyString(input?.titleRu || titleUz, 'titleRu', { max: 300 });
      const titleEn = assertNonEmptyString(input?.titleEn || titleUz, 'titleEn', { max: 300 });
      const romanNumeral = assertNonEmptyString(input?.romanNumeral || String(chapterNumber), 'romanNumeral', { max: 10 });
      const isPublished = input?.isPublished !== false;

      const secExists = await db.select().from(sections).where(eq(sections.sectionNumber, sectionId)).get();
      if (!secExists) throw new EndpointError('Referenced section does not exist', { code: 'INVALID_SECTION' });

      const [saved] = await db
        .insert(chapters)
        .values({
          chapterNumber,
          sectionId,
          romanNumeral,
          titleUz,
          titleRu,
          titleEn,
          sortOrder: Number(input?.sortOrder ?? chapterNumber),
          isPublished,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: chapters.chapterNumber,
          set: { sectionId, romanNumeral, titleUz, titleRu, titleEn, isPublished, updatedAt: new Date() },
        })
        .returning()
        .run();

      await logAudit({
        actorTgId: actor.tgId,
        actorRole: actor.roleCode,
        action: 'chapter.save',
        targetEntity: 'chapter',
        targetId: chapterNumber,
      });
      return { chapter: saved };
    }
    if (action === 'delete') {
      const actor = await requireAdminPermission(ctx.initData.user.id, 'content.delete');
      const chapterNumber = assertPositiveInt(input?.chapterNumber, 'chapterNumber');
      const hasArticles = await db.$count(articles, eq(articles.chapterId, chapterNumber));
      if (hasArticles > 0) {
        throw new EndpointError('Cannot delete chapter while articles reference it', { code: 'HAS_CHILDREN' });
      }
      await db.delete(chapters).where(eq(chapters.chapterNumber, chapterNumber)).run();
      await logAudit({
        actorTgId: actor.tgId,
        actorRole: actor.roleCode,
        action: 'chapter.delete',
        targetEntity: 'chapter',
        targetId: chapterNumber,
      });
      return { deleted: true };
    }
  }

  // ---------------- ARTICLES ----------------
  if (entity === 'article') {
    if (action === 'list') {
      await requireAdminPermission(ctx.initData.user.id, 'content.view');
      const items = await db.select().from(articles).orderBy(asc(articles.articleNumber)).all();
      return { items };
    }
    if (action === 'versions') {
      await requireAdminPermission(ctx.initData.user.id, 'content.view');
      const articleNumber = assertPositiveInt(input?.articleNumber, 'articleNumber');
      const items = await db
        .select()
        .from(articleVersions)
        .where(eq(articleVersions.articleNumber, articleNumber))
        .orderBy(desc(articleVersions.versionNumber))
        .all();
      return { items };
    }
    if (action === 'save') {
      const actor = await requireAdminPermission(ctx.initData.user.id, 'content.edit');
      const articleNumber = assertPositiveInt(input?.articleNumber, 'articleNumber', { min: 1, max: 500 });
      const sectionId = assertPositiveInt(input?.sectionId, 'sectionId', { min: 1, max: 20 });
      const chapterId = input?.chapterId ? assertPositiveInt(input.chapterId, 'chapterId', { min: 1, max: 100 }) : null;
      const titleUz = assertNonEmptyString(input?.titleUz || `${articleNumber}-modda`, 'titleUz', { max: 200 });
      const titleRu = assertNonEmptyString(input?.titleRu || `Статья ${articleNumber}`, 'titleRu', { max: 200 });
      const titleEn = assertNonEmptyString(input?.titleEn || `Article ${articleNumber}`, 'titleEn', { max: 200 });
      const bodyUz = assertNonEmptyString(input?.bodyUz, 'bodyUz', { min: 10, max: 40000 });
      const bodyRu = assertNonEmptyString(input?.bodyRu || bodyUz, 'bodyRu', { min: 10, max: 40000 });
      const bodyEn = assertNonEmptyString(input?.bodyEn || bodyUz, 'bodyEn', { min: 10, max: 40000 });
      const status = ['published', 'draft', 'archived'].includes(input?.status) ? input.status : 'published';

      if (status !== 'draft' && !actor.permissions.includes('content.publish')) {
        throw new EndpointError('Publishing articles requires content.publish permission', { code: 'FORBIDDEN' });
      }

      const existing = await db.select().from(articles).where(eq(articles.articleNumber, articleNumber)).get();
      if (existing) {
        const verCount = await db.$count(articleVersions, eq(articleVersions.articleNumber, articleNumber));
        await db
          .insert(articleVersions)
          .values({
            articleId: existing.id,
            articleNumber,
            versionNumber: verCount + 1,
            titleUz: existing.titleUz,
            bodyUz: existing.bodyUz,
            bodyRu: existing.bodyRu,
            bodyEn: existing.bodyEn,
            changeSummary: typeof input?.changeSummary === 'string' ? input.changeSummary.slice(0, 300) : 'Admin update',
            editedByTgId: actor.tgId,
          })
          .run();
      }

      const nowIso = new Date().toISOString();
      const [saved] = await db
        .insert(articles)
        .values({
          articleNumber,
          sectionId,
          chapterId,
          titleUz,
          titleRu,
          titleEn,
          bodyUz,
          bodyRu,
          bodyEn,
          searchTextUz: normalizeSearchText(`${titleUz} ${bodyUz}`),
          searchTextRu: normalizeSearchText(`${titleRu} ${bodyRu}`),
          searchTextEn: normalizeSearchText(`${titleEn} ${bodyEn}`),
          amendmentNote: input?.amendmentNote ? String(input.amendmentNote).slice(0, 500) : null,
          sourceUrl: input?.sourceUrl || 'https://lex.uz/docs/-6445145',
          sourceVersion: input?.sourceVersion || 'Manual editorial update',
          lastVerifiedAt: nowIso,
          status,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: articles.articleNumber,
          set: {
            sectionId,
            chapterId,
            titleUz,
            titleRu,
            titleEn,
            bodyUz,
            bodyRu,
            bodyEn,
            searchTextUz: normalizeSearchText(`${titleUz} ${bodyUz}`),
            searchTextRu: normalizeSearchText(`${titleRu} ${bodyRu}`),
            searchTextEn: normalizeSearchText(`${titleEn} ${bodyEn}`),
            amendmentNote: input?.amendmentNote ? String(input.amendmentNote).slice(0, 500) : null,
            status,
            lastVerifiedAt: nowIso,
            updatedAt: new Date(),
          },
        })
        .returning()
        .run();

      await logAudit({
        actorTgId: actor.tgId,
        actorRole: actor.roleCode,
        action: 'article.save',
        targetEntity: 'article',
        targetId: articleNumber,
        metadata: { status },
      });

      return { article: saved };
    }
    if (action === 'set_status') {
      const actor = await requireAdminPermission(ctx.initData.user.id, 'content.publish');
      const articleNumber = assertPositiveInt(input?.articleNumber, 'articleNumber');
      const status = ['published', 'draft', 'archived'].includes(input?.status) ? input.status : 'published';
      const [updated] = await db
        .update(articles)
        .set({ status, updatedAt: new Date() })
        .where(eq(articles.articleNumber, articleNumber))
        .returning()
        .run();
      await logAudit({
        actorTgId: actor.tgId,
        actorRole: actor.roleCode,
        action: `article.${status}`,
        targetEntity: 'article',
        targetId: articleNumber,
      });
      return { article: updated };
    }
    if (action === 'delete') {
      const actor = await requireAdminPermission(ctx.initData.user.id, 'content.delete');
      const articleNumber = assertPositiveInt(input?.articleNumber, 'articleNumber');
      await db.delete(articles).where(eq(articles.articleNumber, articleNumber)).run();
      await logAudit({
        actorTgId: actor.tgId,
        actorRole: actor.roleCode,
        action: 'article.delete',
        targetEntity: 'article',
        targetId: articleNumber,
      });
      return { deleted: true };
    }
  }

  // ---------------- QUIZZES ----------------
  if (entity === 'quiz') {
    if (action === 'list') {
      await requireAdminPermission(ctx.initData.user.id, 'content.view');
      const quizList = await db.select().from(quizzes).orderBy(asc(quizzes.id)).all();
      const qList = await db.select().from(questions).orderBy(desc(questions.id)).all();
      const optList = await db.select().from(questionOptions).all();
      const optsByQ = new Map();
      for (const o of optList) {
        if (!optsByQ.has(o.questionId)) optsByQ.set(o.questionId, []);
        optsByQ.get(o.questionId).push(o);
      }
      return {
        quizzes: quizList,
        questions: qList.map((q) => ({ ...q, options: optsByQ.get(q.id) || [] })),
      };
    }
    if (action === 'save') {
      const actor = await requireAdminPermission(ctx.initData.user.id, 'quiz.edit');
      const slug = assertNonEmptyString(input?.slug, 'slug', { min: 2, max: 100 });
      const titleUz = assertNonEmptyString(input?.titleUz, 'titleUz', { max: 250 });
      const titleRu = assertNonEmptyString(input?.titleRu || titleUz, 'titleRu', { max: 250 });
      const titleEn = assertNonEmptyString(input?.titleEn || titleUz, 'titleEn', { max: 250 });
      const difficulty = ['easy', 'medium', 'hard'].includes(input?.difficulty) ? input.difficulty : 'medium';

      const [saved] = await db
        .insert(quizzes)
        .values({
          slug,
          category: input?.category || 'general',
          difficulty,
          titleUz,
          titleRu,
          titleEn,
          descriptionUz: input?.descriptionUz ?? '',
          descriptionRu: input?.descriptionRu ?? '',
          descriptionEn: input?.descriptionEn ?? '',
          questionCount: Number(input?.questionCount || 10),
          timeLimitSeconds: Number(input?.timeLimitSeconds || 300),
          isDaily: Boolean(input?.isDaily),
          isPublished: input?.isPublished !== false,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: quizzes.slug,
          set: {
            category: input?.category || 'general',
            difficulty,
            titleUz,
            titleRu,
            titleEn,
            descriptionUz: input?.descriptionUz ?? '',
            descriptionRu: input?.descriptionRu ?? '',
            descriptionEn: input?.descriptionEn ?? '',
            questionCount: Number(input?.questionCount || 10),
            timeLimitSeconds: Number(input?.timeLimitSeconds || 300),
            isPublished: input?.isPublished !== false,
            updatedAt: new Date(),
          },
        })
        .returning()
        .run();

      await logAudit({
        actorTgId: actor.tgId,
        actorRole: actor.roleCode,
        action: 'quiz.save',
        targetEntity: 'quiz',
        targetId: slug,
      });
      return { quiz: saved };
    }
    if (action === 'delete') {
      const actor = await requireAdminPermission(ctx.initData.user.id, 'quiz.delete');
      const quizId = assertPositiveInt(input?.id, 'id');
      await db.delete(quizzes).where(eq(quizzes.id, quizId)).run();
      await logAudit({
        actorTgId: actor.tgId,
        actorRole: actor.roleCode,
        action: 'quiz.delete',
        targetEntity: 'quiz',
        targetId: quizId,
      });
      return { deleted: true };
    }
  }

  // ---------------- QUESTIONS ----------------
  if (entity === 'question') {
    if (action === 'save') {
      const actor = await requireAdminPermission(ctx.initData.user.id, 'quiz.edit');
      const promptUz = assertNonEmptyString(input?.promptUz, 'promptUz', { min: 5, max: 1000 });
      const promptRu = assertNonEmptyString(input?.promptRu || promptUz, 'promptRu', { min: 5, max: 1000 });
      const promptEn = assertNonEmptyString(input?.promptEn || promptUz, 'promptEn', { min: 5, max: 1000 });
      const explanationUz = assertNonEmptyString(input?.explanationUz, 'explanationUz', { min: 5, max: 2000 });
      const explanationRu = assertNonEmptyString(input?.explanationRu || explanationUz, 'explanationRu', { max: 2000 });
      const explanationEn = assertNonEmptyString(input?.explanationEn || explanationUz, 'explanationEn', { max: 2000 });
      const difficulty = ['easy', 'medium', 'hard'].includes(input?.difficulty) ? input.difficulty : 'medium';

      const options = Array.isArray(input?.options) ? input.options : [];
      if (options.length < 2 || options.length > 6) {
        throw new EndpointError('Question must have between 2 and 6 options', { code: 'INVALID_OPTIONS' });
      }
      if (!options.some((o) => Boolean(o.isCorrect))) {
        throw new EndpointError('At least one option must be marked correct', { code: 'MISSING_CORRECT_OPTION' });
      }

      let savedQ;
      if (input?.id) {
        const qId = assertPositiveInt(input.id, 'id');
        [savedQ] = await db
          .update(questions)
          .set({
            quizId: input?.quizId ? Number(input.quizId) : null,
            sectionId: input?.sectionId ? Number(input.sectionId) : null,
            articleNumber: input?.articleNumber ? Number(input.articleNumber) : null,
            difficulty,
            promptUz,
            promptRu,
            promptEn,
            explanationUz,
            explanationRu,
            explanationEn,
            sourceArticleRef: input?.articleNumber ? `${input.articleNumber}-modda` : null,
            isPublished: input?.isPublished !== false,
            updatedAt: new Date(),
          })
          .where(eq(questions.id, qId))
          .returning()
          .run();
        await db.delete(questionOptions).where(eq(questionOptions.questionId, qId)).run();
      } else {
        [savedQ] = await db
          .insert(questions)
          .values({
            quizId: input?.quizId ? Number(input.quizId) : null,
            sectionId: input?.sectionId ? Number(input.sectionId) : null,
            articleNumber: input?.articleNumber ? Number(input.articleNumber) : null,
            difficulty,
            promptUz,
            promptRu,
            promptEn,
            explanationUz,
            explanationRu,
            explanationEn,
            sourceArticleRef: input?.articleNumber ? `${input.articleNumber}-modda` : null,
            isPublished: input?.isPublished !== false,
          })
          .returning()
          .run();
      }

      const optRows = options.map((o, idx) => ({
        questionId: savedQ.id,
        optionIndex: idx,
        textUz: assertNonEmptyString(o.textUz, `options[${idx}].textUz`, { max: 500 }),
        textRu: assertNonEmptyString(o.textRu || o.textUz, `options[${idx}].textRu`, { max: 500 }),
        textEn: assertNonEmptyString(o.textEn || o.textUz, `options[${idx}].textEn`, { max: 500 }),
        isCorrect: Boolean(o.isCorrect),
      }));
      await db.insert(questionOptions).values(optRows).run();

      await logAudit({
        actorTgId: actor.tgId,
        actorRole: actor.roleCode,
        action: 'question.save',
        targetEntity: 'question',
        targetId: savedQ.id,
      });

      return { question: savedQ };
    }
    if (action === 'delete') {
      const actor = await requireAdminPermission(ctx.initData.user.id, 'quiz.delete');
      const qId = assertPositiveInt(input?.id, 'id');
      await db.delete(questionOptions).where(eq(questionOptions.questionId, qId)).run();
      await db.delete(questions).where(eq(questions.id, qId)).run();
      await logAudit({
        actorTgId: actor.tgId,
        actorRole: actor.roleCode,
        action: 'question.delete',
        targetEntity: 'question',
        targetId: qId,
      });
      return { deleted: true };
    }
  }

  throw new EndpointError('Unsupported content management operation', { code: 'INVALID_OPERATION' });
}
