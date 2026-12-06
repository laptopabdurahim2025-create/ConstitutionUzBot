# Database Architecture (`tgcloud/schema.js`)

Constitution UZ uses Telegram Serverless's persistent SQLite database via the official `sdk/db` DSL.

## Platform Constraints Observed
- **No foreign keys:** Telegram Serverless disables `PRAGMA foreign_keys` and rejects `.references()` / `foreignKey()`. Relational integrity is enforced in `tgcloud/lib/` application code.
- **Always async:** Every `db.select`, `db.insert`, `db.update`, `db.delete`, `db.$count`, and raw `db.all/get/run` call is `await`ed.
- **Separated migrations:** `npx tgcloud push` deploys `schema.js`; `npx tgcloud migrate` applies reviewed DDL changes.

## 26 Normalized Tables

| Group | Tables |
|---|---|
| Identity & Access | `users`, `user_preferences`, `admins`, `admin_roles` |
| Constitution Content | `sections`, `chapters`, `articles`, `article_versions`, `content_sources` |
| User Study State | `favorites`, `reading_history`, `bookmarks` |
| Quiz & Gamification | `quizzes`, `questions`, `question_options`, `quiz_attempts`, `user_answers`, `achievements`, `user_achievements`, `daily_activity`, `leaderboard_snapshots` |
| Communication & Ops | `notifications`, `announcements`, `audit_logs`, `app_settings`, `reports` |

## Idempotent Constitution Import & Verification

Run locally to re-fetch and verify all 155 articles against `lex.uz/docs/-6445145`, `lex.uz/docs/6445147`, and `constitution.gov.uz`:

```bash
npm run constitution:import
npm run constitution:validate
```

- **Verified Structure:** Preamble + 6 Sections + 27 Chapters + 155 Articles (Note: Section VI contains Articles 154–155 directly with `chapterId = null`).
- **2026 Amendments Included:** Constitutional Law `OʻRQ-1158` (13.07.2026, effective 25.07.2026) in Articles 15, 109 (`24` & `24¹`), 131, 134, and 151.
- **Import Report:** Saved to `scripts/constitution-import-report.json`.
