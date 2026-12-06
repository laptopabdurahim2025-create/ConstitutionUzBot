# Security Architecture

## 1. Verified Identity (`ctx.initData.user`)
- Every Telegram Serverless endpoint receives `ctx.initData` validated cryptographically by Telegram's platform before execution. Calls without valid `initData` are rejected with HTTP `401`.
- Client-supplied user IDs, roles, admin flags, and quiz scores are **never trusted**.

## 2. Server-Side RBAC & Protected Owner
- Every admin endpoint enforces `requireAdminPermission(ctx.initData.user.id, '<permission>')`.
- The `owner` record carries `isProtectedOwner: true` and cannot be blocked, demoted, or deleted by any admin.
- Initial owner bootstrap requires matching `INITIAL_OWNER_TG_ID` configured in `tgcloud/lib/owner-config.js`.

## 3. Quiz Anti-Exploit Protections
- `getQuiz` strips `isCorrect` from every option sent to the frontend.
- `submitQuiz` grades answers server-side against `question_options.isCorrect`, enforces `attempt.userId === user.id`, verifies `option.questionId === questionId`, enforces `uniqueIndex(attemptId, questionId)`, and atomically transitions `status: 'in_progress' -> 'completed'` so duplicate submissions are rejected with `ATTEMPT_ALREADY_SUBMITTED`.

## 4. Safe Messaging & Output Escaping
- All user-supplied fields rendered into Telegram HTML messages are escaped via `escapeHtml()` (`tgcloud/lib/validation.js`).
- Broadcasts respect Telegram anti-spam rules and only message users with `botStarted === true && botBlocked === false && status === 'active'`.

## 5. Secrets Hygiene
- `.tgcloud/`, `.env`, and `node_modules/` are excluded in `.gitignore`.
- No Bot API token or CLI access token is ever stored in source code or frontend bundles.
