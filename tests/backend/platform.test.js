import './helpers/sdk-loader.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

const sdk = await import('sdk');
const schema = await import('../../tgcloud/schema.js');
const seed = await import('../../tgcloud/lib/seed.js');
const ownerConfig = await import('../../tgcloud/lib/owner-config.js');

const getDashboard = (await import('../../tgcloud/endpoints/getDashboard.js')).default;
const getSections = (await import('../../tgcloud/endpoints/getSections.js')).default;
const getChapters = (await import('../../tgcloud/endpoints/getChapters.js')).default;
const getArticles = (await import('../../tgcloud/endpoints/getArticles.js')).default;
const getArticle = (await import('../../tgcloud/endpoints/getArticle.js')).default;
const searchArticles = (await import('../../tgcloud/endpoints/searchArticles.js')).default;
const toggleFavorite = (await import('../../tgcloud/endpoints/toggleFavorite.js')).default;
const getFavorites = (await import('../../tgcloud/endpoints/getFavorites.js')).default;
const getQuiz = (await import('../../tgcloud/endpoints/getQuiz.js')).default;
const submitQuiz = (await import('../../tgcloud/endpoints/submitQuiz.js')).default;
const getLeaderboard = (await import('../../tgcloud/endpoints/getLeaderboard.js')).default;
const updatePreferences = (await import('../../tgcloud/endpoints/updatePreferences.js')).default;

const adminGetOverview = (await import('../../tgcloud/endpoints/adminGetOverview.js')).default;
const adminGetUsers = (await import('../../tgcloud/endpoints/adminGetUsers.js')).default;
const adminUpdateUser = (await import('../../tgcloud/endpoints/adminUpdateUser.js')).default;
const adminManageContent = (await import('../../tgcloud/endpoints/adminManageContent.js')).default;
const adminBroadcast = (await import('../../tgcloud/endpoints/adminBroadcast.js')).default;
const adminGetAuditLogs = (await import('../../tgcloud/endpoints/adminGetAuditLogs.js')).default;
const adminSeedContent = (await import('../../tgcloud/endpoints/adminSeedContent.js')).default;

const messageHandler = (await import('../../tgcloud/handlers/message.js')).default;
const callbackHandler = (await import('../../tgcloud/handlers/callback_query.js')).default;
const inlineHandler = (await import('../../tgcloud/handlers/inline_query.js')).default;

const OWNER_TG_ID = ownerConfig.INITIAL_OWNER_TG_ID || 900001;
const USER_TG_ID = 100001;
const OTHER_USER_TG_ID = 100002;

const ctxFor = (id, username = 'user', first_name = 'User') => ({
  initData: { user: { id, username, first_name, language_code: 'uz' } },
});
const alisherCtx = ctxFor(USER_TG_ID, 'alisher', 'Alisher');

test('1. Database schema initialization and idempotent 155-article seeding', async () => {
  sdk.initTestDatabase(schema);
  const firstRun = await seed.seedConstitutionData();
  assert.equal(firstRun.articles, 155);
  assert.equal(firstRun.sections, 6);
  assert.equal(firstRun.chapters, 27);

  // Second run must be idempotent and produce zero duplicates
  const secondRun = await seed.seedConstitutionData();
  assert.equal(secondRun.skipped, true);
  assert.equal(await sdk.db.$count(schema.articles), 155);
  assert.equal(await sdk.db.$count(schema.sections), 6);
  assert.equal(await sdk.db.$count(schema.chapters), 27);

  await seed.seedQuizzesAndAchievements();
  assert.ok((await sdk.db.$count(schema.questions)) >= 45);
});

test('2. User registration, sections/chapters/articles retrieval, search & favorites', async () => {
  const dash = await getDashboard({}, alisherCtx);
  assert.equal(dash.user.tgId, USER_TG_ID);
  assert.equal(dash.overview.counts.articles, 155);
  assert.equal(dash.preferences.uiLanguage, 'uz');
  assert.equal(dash.admin, null);

  const secs = await getSections({}, alisherCtx);
  assert.equal(secs.sections.length, 6);
  assert.ok(secs.preamble.bodyUz.includes('Biz, Oʻzbekistonning yagona xalqi'));

  const chaps = await getChapters({}, alisherCtx);
  assert.equal(chaps.chapters.length, 27);

  const allArts = await getArticles({ page: 1, pageSize: 160 }, alisherCtx);
  assert.equal(allArts.total, 155);

  const art15 = await getArticle({ articleNumber: 15 }, alisherCtx);
  assert.ok(art15.article.bodyUz.includes('maxsus huquqiy rejim'));
  assert.equal(art15.prevArticleNumber, 14);
  assert.equal(art15.nextArticleNumber, 16);

  const srchNum = await searchArticles({ query: '109' }, alisherCtx);
  assert.equal(srchNum.items[0].articleNumber, 109);

  const srchText = await searchArticles({ query: 'ixtisoslashgan sudlar' }, alisherCtx);
  assert.ok(srchText.items.some((a) => a.articleNumber === 131));

  const fav1 = await toggleFavorite({ articleNumber: 15 }, alisherCtx);
  assert.equal(fav1.isFavorite, true);
  const favList = await getFavorites({}, alisherCtx);
  assert.equal(favList.items.length, 1);

  const prefRes = await updatePreferences({ uiLanguage: 'en', fontSize: 'lg' }, alisherCtx);
  assert.equal(prefRes.preferences.uiLanguage, 'en');
  assert.equal(prefRes.preferences.fontSize, 'lg');
});

test('3. Quiz server-side grading, leaderboard & anti-exploit protections', async () => {
  const started = await getQuiz({ action: 'start', difficulty: 'easy', count: 5 }, alisherCtx);
  assert.equal(started.questions.length, 5);

  // Verify isCorrect is NEVER leaked to client
  for (const q of started.questions) {
    for (const o of q.options) {
      assert.equal('isCorrect' in o, false);
    }
  }

  // Answer all 5 questions (fetch correct IDs from DB only for test verification)
  const answers = [];
  for (const q of started.questions) {
    const correctOpt = await sdk.db
      .select()
      .from(schema.questionOptions)
      .where(sdk.and(sdk.eq(schema.questionOptions.questionId, q.id), sdk.eq(schema.questionOptions.isCorrect, true)))
      .get();
    answers.push({ questionId: q.id, selectedOptionId: correctOpt.id });
  }

  const result = await submitQuiz(
    { attemptId: started.attempt.id, answers, timeSpentSeconds: 45 },
    alisherCtx,
  );
  assert.equal(result.attempt.correctCount, 5);
  assert.equal(result.attempt.scorePct, 100);
  assert.ok(result.attempt.pointsEarned > 0);

  // Exploit check 1: duplicate quiz submission must throw
  await assert.rejects(
    () => submitQuiz({ attemptId: started.attempt.id, answers, timeSpentSeconds: 10 }, alisherCtx),
    (err) => err instanceof sdk.EndpointError && err.parameters.code === 'ATTEMPT_ALREADY_SUBMITTED',
  );

  // Exploit check 2: daily challenge cannot be completed twice on same day
  const daily1 = await getQuiz({ action: 'start', mode: 'daily', count: 5 }, alisherCtx);
  await submitQuiz({ attemptId: daily1.attempt.id, answers: [], timeSpentSeconds: 12 }, alisherCtx);
  await assert.rejects(
    () => getQuiz({ action: 'start', mode: 'daily', count: 5 }, alisherCtx),
    (err) => err instanceof sdk.EndpointError && err.parameters.code === 'DAILY_ALREADY_COMPLETED',
  );

  const lb = await getLeaderboard({ period: 'all_time' }, alisherCtx);
  assert.ok(lb.items.length >= 1);
  assert.equal(lb.myRank.rank, 1);
});

test('4. RBAC authorization, protected owner invariant & admin CMS + audit logs', async () => {
  // Normal user MUST be rejected from admin endpoints and owner bootstrap
  await assert.rejects(
    () => adminGetOverview({}, alisherCtx),
    (err) => err instanceof sdk.EndpointError && err.parameters.code === 'FORBIDDEN',
  );
  await assert.rejects(
    () => adminSeedContent({ action: 'bootstrap_owner' }, alisherCtx),
    (err) =>
      err instanceof sdk.EndpointError &&
      ['OWNER_BOOTSTRAP_LOCKED', 'OWNER_ALREADY_EXISTS'].includes(err.parameters.code),
  );

  // Register owner & bootstrap if not already auto-bootstrapped from INITIAL_OWNER_TG_ID
  await getDashboard({}, ctxFor(OWNER_TG_ID, 'owner_abdurahim', 'Abdurahim'));
  if (!ownerConfig.INITIAL_OWNER_TG_ID) {
    await seed.bootstrapOwner(OWNER_TG_ID);
  }

  const ownerDash = await getDashboard({}, ctxFor(OWNER_TG_ID, 'owner_abdurahim', 'Abdurahim'));
  assert.equal(ownerDash.admin.roleCode, 'owner');

  const overview = await adminGetOverview({}, ctxFor(OWNER_TG_ID, 'owner_abdurahim', 'Abdurahim'));
  assert.equal(overview.metrics.totalArticles, 155);
  assert.ok(overview.metrics.totalUsers >= 2);

  // Grant moderator role to OTHER_USER_TG_ID
  await getDashboard({}, ctxFor(OTHER_USER_TG_ID, 'mod_user', 'Moderator'));
  await adminUpdateUser(
    { action: 'set_role', targetTgId: OTHER_USER_TG_ID, roleCode: 'moderator' },
    ctxFor(OWNER_TG_ID, 'owner_abdurahim', 'Abdurahim'),
  );

  // Moderator cannot modify or demote protected Owner
  await assert.rejects(
    () =>
      adminUpdateUser(
        { action: 'set_role', targetTgId: OWNER_TG_ID, roleCode: null },
        ctxFor(OWNER_TG_ID, 'owner_abdurahim', 'Abdurahim'),
      ),
    (err) => err instanceof sdk.EndpointError && err.parameters.code === 'OWNER_PROTECTED',
  );

  // Moderator cannot access content editing (requires content.edit)
  await assert.rejects(
    () =>
      adminManageContent(
        { entity: 'article', action: 'save', articleNumber: 1, sectionId: 1, bodyUz: 'Attempted overwrite' },
        ctxFor(OTHER_USER_TG_ID, 'mod_user', 'Moderator'),
      ),
    (err) => err instanceof sdk.EndpointError && err.parameters.code === 'FORBIDDEN',
  );

  // Block and unblock user
  const blockedRes = await adminUpdateUser(
    { action: 'set_status', targetTgId: USER_TG_ID, status: 'blocked' },
    ctxFor(OTHER_USER_TG_ID, 'mod_user', 'Moderator'),
  );
  assert.equal(blockedRes.user.status, 'blocked');

  // Blocked user cannot call endpoints
  await assert.rejects(
    () => getDashboard({}, alisherCtx),
    (err) => err instanceof sdk.EndpointError && err.parameters.code === 'USER_BLOCKED',
  );

  await adminUpdateUser(
    { action: 'set_status', targetTgId: USER_TG_ID, status: 'active' },
    ctxFor(OTHER_USER_TG_ID, 'mod_user', 'Moderator'),
  );

  // Audit logs & user search exist
  const usersRes = await adminGetUsers({ search: 'alisher' }, ctxFor(OWNER_TG_ID, 'owner_abdurahim', 'Abdurahim'));
  assert.equal(usersRes.items.length, 1);

  const logsRes = await adminGetAuditLogs({ action: 'logs' }, ctxFor(OWNER_TG_ID, 'owner_abdurahim', 'Abdurahim'));
  assert.ok(logsRes.items.length >= 3);

  // Single-user targeted message (mark botStarted=true first since test registered via Mini App)
  await sdk.db.update(schema.users).set({ botStarted: true }).where(sdk.eq(schema.users.tgId, USER_TG_ID)).run();
  sdk.resetMockApiCalls();
  const singleRes = await adminBroadcast(
    {
      action: 'send',
      audience: 'single',
      targetTgId: USER_TG_ID,
      title: 'Shaxsiy xabar',
      messageHtml: 'Salom Alisher!',
    },
    ctxFor(OWNER_TG_ID, 'owner_abdurahim', 'Abdurahim'),
  );
  assert.equal(singleRes.announcement.totalTargets, 1);
  assert.equal(singleRes.announcement.successCount, 1);
  assert.ok(sdk.mockApiCalls.some((c) => c.method === 'sendMessage' && c.params.chat_id === USER_TG_ID));
});

test('5. Telegram bot handlers (/start, /help, direct article, invalid callback, inline query)', async () => {
  sdk.resetMockApiCalls();
  await messageHandler({ chat: { id: 555 }, from: { id: 555, first_name: 'Bobur', username: 'bobur_uz' }, text: '/start' });
  assert.ok(sdk.mockApiCalls.some((c) => c.method === 'sendMessage' && c.params.chat_id === 555 && c.params.text.includes('Constitution UZ')));
  assert.ok(
    sdk.mockApiCalls.some(
      (c) =>
        c.method === 'sendMessage' &&
        c.params.chat_id === OWNER_TG_ID &&
        c.params.text.includes('Yangi foydalanuvchi roʻyxatdan oʻtdi!') &&
        c.params.text.includes('Bobur') &&
        c.params.text.includes('@bobur_uz') &&
        c.params.text.includes('555') &&
        c.params.text.includes('Vaqt (UTC):'),
    ),
  );

  sdk.resetMockApiCalls();
  await messageHandler({ chat: { id: 555 }, from: { id: 555, first_name: 'Bobur' }, text: '15' });
  assert.ok(sdk.mockApiCalls.some((c) => c.method === 'sendMessage' && c.params.text.includes('15-modda')));

  // Invalid callback query must still answerCallbackQuery cleanly without throwing
  sdk.resetMockApiCalls();
  await callbackHandler({
    id: 'cb_1',
    from: { id: 555, first_name: 'Bobur' },
    data: 'invalid:garbage:999',
    message: { chat: { id: 555 }, message_id: 10 },
  });
  assert.ok(sdk.mockApiCalls.some((c) => c.method === 'answerCallbackQuery'));

  // Inline query returns matching Constitution articles
  sdk.resetMockApiCalls();
  await inlineHandler({ id: 'iq_1', from: { id: 555 }, query: 'Toshkent' });
  const iqCall = sdk.mockApiCalls.find((c) => c.method === 'answerInlineQuery');
  assert.ok(iqCall);
  assert.ok(iqCall.params.results.some((r) => r.id === 'art_6'));
});
