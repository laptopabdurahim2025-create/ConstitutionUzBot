# Deployment Guide (Telegram Serverless)

## Prerequisites
- Node.js 18+ (tested on Node v26.13.1)
- `@tgcloud/cli` 0.2.0 (installed in `devDependencies`)
- Bot `@ConstitutionUzBot` created in `@BotFather` with **Serverless** enabled

## Step-by-Step Deployment

### 1. Authenticate CLI
In `@BotFather` → select `@ConstitutionUzBot` → **Serverless** → **CLI Access** → **Access token**.
```bash
npx tgcloud login
```
*(In CI, set the `TGCLOUD_TOKEN` environment variable instead of interactive login.)*

### 2. Configure Initial Owner
Set `INITIAL_OWNER_TG_ID` in `tgcloud/lib/owner-config.js` to your numeric Telegram ID.

### 3. Build Frontend & Deploy Modules + Static Mini App
```bash
npm run build
npx tgcloud push
```
Note the deployed Mini App URL printed by `tgcloud push` (e.g. `https://app<app_id>.tgcloud.ai/`).

### 4. Apply Database Migrations
`push` never mutates the database schema automatically. Review and apply migrations separately:
```bash
npx tgcloud migrate --dry-run
npx tgcloud migrate
```

### 5. Verify Webhook & Endpoints
```bash
npx tgcloud webhook
npx tgcloud run endpoints/getDashboard '{}' --ctx '{ initData: { user: { id: 1 } } }'
```

### 6. Connect Mini App URL to @BotFather
1. In `@BotFather` → `/mybots` → `@ConstitutionUzBot` → **Bot Settings** → **Menu Button** → **Configure menu button** → enter `https://app<app_id>.tgcloud.ai/`.
2. Optionally configure the Main Mini App in `@BotFather` → **Mini App**.
3. Save `https://app<app_id>.tgcloud.ai/` in the Admin Overview settings panel (or `INITIAL_MINI_APP_URL` in `tgcloud/lib/owner-config.js`) so bot inline buttons launch the Mini App directly inside Telegram.
