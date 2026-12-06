# Contributing Guidelines

## Code Conventions
- **Backend (`tgcloud/`):** ES Modules with explicit `.js` extensions on relative imports. Flat `handlers/` and `endpoints/` directories. Always `await` DB queries. No foreign keys in `schema.js`. No npm packages inside `tgcloud/`.
- **Frontend (`src/`):** Strict TypeScript (`tsc --noEmit`), Lucide React icons via `AppIcon` (never emojis in Mini App UI), and centralized translations in `src/locales/`.

## Verification Before Committing
```bash
npm run constitution:validate
npm run typecheck
npm run lint
npm run test
npm run build
```
