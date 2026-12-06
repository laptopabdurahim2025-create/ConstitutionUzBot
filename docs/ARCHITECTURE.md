# System Architecture — Constitution UZ

## Overview

Constitution UZ runs natively on **Telegram Serverless** without any external VPS, Node.js HTTP server, or third-party database host.

```text
Telegram User / Bot Chat              Telegram Mini App (WebView)
          │                                       │
          │ Bot Updates                           │ Telegram.WebApp.Serverless.call()
          ▼                                       ▼
┌──────────────────────┐              ┌──────────────────────────┐
│ tgcloud/handlers/    │              │ tgcloud/endpoints/       │
│  - message.js        │              │  - verified ctx.initData │
│  - callback_query.js │              │  - 27 flat API endpoints │
│  - inline_query.js   │              └────────────┬─────────────┘
│  - my_chat_member.js │                           │
└──────────┬───────────┘                           │
           │                                       │
           └──────────────┬────────────────────────┘
                          ▼
               ┌──────────────────────┐
               │ tgcloud/lib/         │
               │  - seed.js           │
               │  - users.js          │
               │  - articles.js       │
               │  - quiz-engine.js    │
               │  - permissions.js    │
               │  - bot/keyboards.js  │
               └──────────┬───────────┘
                          ▼
               ┌──────────────────────┐
               │ SQLite (sdk/db)      │
               │ tgcloud/schema.js    │
               │ (26 normalized tables│
               └──────────────────────┘
```

## Runtime Separation

1. **Backend (`tgcloud/`):** Pure JavaScript ES Modules executed in Telegram's V8 isolate. Zero npm imports, zero filesystem calls, zero Node `Buffer`. All relative imports end in `.js`.
2. **Frontend (`src/`):** React 19 + TypeScript + Vite 8 + Tailwind CSS v4 compiled to static files in `dist/` and hosted by Telegram Serverless (`tgcloud.jsonc` → `"static": { "source": "dist", "spa": true }`).
3. **Browser Preview Mode:** When opened in a standard browser outside Telegram (`!window.Telegram.WebApp.initData`), `src/services/api.ts` lazily loads read-only Constitution data so readers can preview the UI. All `admin*` calls throw `401 UNAUTHORIZED` outside verified Telegram sessions.
