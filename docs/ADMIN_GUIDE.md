# Administration & Owner Guide

## 1. Secure Initial Owner Bootstrap

For security, no numeric Telegram ID is hardcoded or invented, and normal users can **never** promote themselves via the Mini App or API.

To configure yourself as the protected **Owner**:

1. Find your numeric Telegram user ID (for example via `@userinfobot`).
2. Open [`tgcloud/lib/owner-config.js`](../tgcloud/lib/owner-config.js) and set:
   ```js
   export const INITIAL_OWNER_TG_ID = 123456789; // your numeric Telegram ID
   ```
3. Build and deploy:
   ```bash
   npm run deploy
   ```
4. Open the Mini App from Telegram (or run `npx tgcloud run endpoints/adminSeedContent '{ action: "bootstrap_owner" }' --ctx '{ initData: { user: { id: 123456789 } } }'`).
5. Your Telegram account is permanently registered with `roleCode: 'owner'` and `isProtectedOwner: true`.

## 2. Role Hierarchy (RBAC)

| Role | Capabilities |
|---|---|
| `owner` | Full control; protected against blocking, modification, or demotion by any admin |
| `super_admin` | Manage users, roles (except `owner`), content, quizzes, broadcasts, settings, and audit logs |
| `admin` | Manage users, content, quizzes, broadcasts, reports, and view audit logs |
| `moderator` | View users, block/unblock abusive accounts, resolve user reports, view audit logs |
| `content_editor` | Create/edit Constitution articles and quiz questions, resolve content reports |

## 3. Content Management (CMS)
- Every edit to an article automatically saves a snapshot in `article_versions` before overwriting.
- Destructive deletions require explicit confirmation dialogs and `content.delete` / `quiz.delete` permission.

## 4. Broadcast System
- Always preview target count and send a **Test to Me** message first.
- Broadcasts only message users who have initiated the bot (`botStarted = true`), are active (`status = 'active'`), and have not blocked the bot (`botBlocked = false`).
- If Telegram returns `403` (user blocked bot), the user is automatically marked `botBlocked = true`.
