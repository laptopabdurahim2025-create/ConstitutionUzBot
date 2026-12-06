# Constitution UZ (`@ConstitutionUzBot`)

A complete, production-grade Telegram ecosystem for exploring the **Constitution of the Republic of Uzbekistan**, studying constitutional law, taking server-graded educational quizzes, and managing constitutional content via an authenticated Administration Dashboard.

- **Telegram Bot:** [@ConstitutionUzBot](https://t.me/ConstitutionUzBot)
- **Repository:** [github.com/laptopabdurahim2025-create/ConstitutionUzBot](https://github.com/laptopabdurahim2025-create/ConstitutionUzBot)
- **Owner / Developer:** Abduraxmonov Abdurahim
- **Primary Architecture:** Telegram Serverless (`@tgcloud/cli` 0.2.0) + SQLite + React 19 / TypeScript / Tailwind CSS v4 Mini App

---

## Brand Identity

![Constitution UZ Brand Reference](docs/brand-reference.jpg)

| Token | Hex | Usage |
|---|---|---|
| Midnight Navy | `#102A43` | Primary legal headers, codex emblem, dark surfaces |
| Royal Blue | `#2563EB` | Interactive actions, pillars, highlights |
| Metallic Gold | `#D4AF62` | Crest, badges, points, `UZ` wordmark |
| Turquoise | `#37BFC0` | Progress indicators, secondary accents |
| White / Slate | `#FFFFFF` / `#F8FAFC` | Light mode reading surfaces |

---

## Key Features

### 1. Complete Verified Constitution Database
- **Preamble (`Muqaddima`)**, **6 Sections**, **27 Chapters**, and all **155 official Articles** (`1-modda`–`155-modda`).
- Extracted and cross-verified from official sources:
  - Uzbek Latin (Primary): [`https://lex.uz/docs/-6445145`](https://lex.uz/docs/-6445145)
  - Russian: [`https://lex.uz/docs/6445147`](https://lex.uz/docs/6445147)
  - English: [`https://constitution.gov.uz/en`](https://constitution.gov.uz/en)
- Includes the latest constitutional amendments (Constitutional Law `OʻRQ-1158`, July 13, 2026; effective July 25, 2026, affecting Articles 15, 109, 131, 134, and 151).
- Idempotent seeding and SHA-256 integrity verification (`scripts/fetch-constitution.mjs`, `scripts/validate-constitution.mjs`).

### 2. Full-Featured Telegram Bot (`tgcloud/handlers/`)
- Commands: `/start`, `/help`, `/menu`, `/constitution`, `/articles`, `/search`, `/quiz`, `/profile`, `/favorites`, `/stats`, `/leaderboard`, `/about`, `/doc`.
- Persistent Uzbek reply menu, inline keyboards, paginated browsers, direct article number lookup (e.g. sending `29`), interactive quiz flow, inline query sharing (`@ConstitutionUzBot 15`), and deep links (`?start=art_15`, `?start=daily`).

### 3. Apple-Inspired Telegram Mini App (`src/`)
- **21 dedicated views:** Home, Constitution, Sections, Chapters, Article List, Article Reader (non-truncated full text, A-/A+ font size, in-article search, copy, Telegram share, favorites, bookmarks with personal notes, issue reporting), Search (number/heading/full-text, history, highlighting, pagination), Favorites, History & Bookmarks, Quiz Categories, Quiz Gameplay, Quiz Results, Daily Challenge, Achievements, Leaderboard, Profile, Notifications, Settings, About, Help, and Admin Dashboard.
- Strict **Lucide React** icon system (`src/components/ui/AppIcon.tsx`), Light & Dark themes synced with Telegram `colorScheme`, and full **Uzbek Latin / Russian / English** localization.

### 4. Server-Side Quiz Engine & Anti-Exploit Security
- Easy / Medium / Hard / Mixed difficulty modes across 5, 10, 20, or 30 questions, plus Daily Challenge and Retry Incorrect Questions.
- Answers are graded exclusively server-side (`tgcloud/lib/quiz-engine.js`) using `ctx.initData.user.id`; `isCorrect` is never exposed to clients before submission, and duplicate submission exploits are blocked.

### 5. Administration Dashboard & RBAC
- Roles: `owner` (protected), `super_admin`, `admin`, `moderator`, `content_editor`.
- Overview analytics & Recharts charts, registered user search/details/block/role management, full CMS CRUD for sections/chapters/articles (with `article_versions` history)/quizzes/questions, safe rate-limited Telegram broadcast system, immutable `audit_logs`, and user report resolution.

---

## Technology Stack

- **Frontend:** React 19, TypeScript 6, Vite 8, Tailwind CSS v4, Lucide React, Framer Motion, Recharts, React Router v7, Zustand
- **Backend:** Telegram Serverless (V8 Isolate ES Modules, `@tgcloud/cli` 0.2.0), built-in SQLite (`sdk/db`), Telegram Bot API (`sdk`), `Telegram.WebApp.Serverless.call()`
- **Testing:** Node.js built-in test runner + `node:sqlite` (`tests/backend/`), Vitest + Testing Library (`tests/frontend/`), ESLint, TypeScript `tsc --noEmit`

---

## Quick Start & Development

```bash
# 1. Install dependencies
npm install

# 2. Re-fetch / verify all 155 official Constitution articles
npm run constitution:import
npm run constitution:validate

# 3. Run Mini App locally (Browser Preview Mode)
npm run dev

# 4. Run all checks (Backend SQLite tests, Frontend Vitest, TypeScript, ESLint, Production Build)
npm run test
npm run typecheck
npm run lint
npm run build
```

---

## Telegram Serverless & BotFather Setup

1. Enable **Serverless** in `@BotFather` for `@ConstitutionUzBot` and copy your CLI access token (`app<id>:<secret>`).
2. Configure your numeric Telegram ID as the protected Owner in `tgcloud/lib/owner-config.js` (`INITIAL_OWNER_TG_ID`). See [`docs/ADMIN_GUIDE.md`](docs/ADMIN_GUIDE.md).
3. Authenticate and deploy:
   ```bash
   npx tgcloud login
   npm run build
   npx tgcloud push
   npx tgcloud migrate
   ```
4. Test handlers/endpoints directly on Telegram Serverless:
   ```bash
   npx tgcloud run endpoints/getDashboard '{}' --ctx '{ initData: { user: { id: 123456789, first_name: "Abdurahim" } } }'
   npx tgcloud run handlers/message '{ chat: { id: 123456789 }, from: { id: 123456789, first_name: "Abdurahim" }, text: "/start" }'
   ```
5. Set the Mini App URL printed by `npx tgcloud push` (`https://app<id>.tgcloud.ai/`) in `@BotFather` (`/setmenubutton` or Bot Settings → Mini App) and in `tgcloud/lib/owner-config.js` / Admin Settings.

---

## Documentation Index

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — System architecture & Telegram Serverless runtime design
- [`docs/DATABASE.md`](docs/DATABASE.md) — All 26 SQLite tables, indexes, and idempotent seeding
- [`docs/ADMIN_GUIDE.md`](docs/ADMIN_GUIDE.md) — Owner bootstrap, RBAC permissions, CMS & broadcast guide
- [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) — Step-by-step Telegram Serverless deployment & BotFather setup
- [`docs/SECURITY.md`](docs/SECURITY.md) — Authentication, anti-exploit protections, and security invariants
- [`docs/CONTRIBUTING.md`](docs/CONTRIBUTING.md) — Engineering conventions and test guidelines
- [`AGENTS.md`](AGENTS.md) — AI & developer project orientation
