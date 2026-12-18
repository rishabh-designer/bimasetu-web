# bimasetu-web

BimaSetu CRM frontend. React 18 + TypeScript + Vite 6 + Ant Design 5 + Tailwind, following **admin-web**:

- All API calls go through `src/services/*` → `src/utils/getRestClient.ts` (bearer token, `{message, data}` unwrap, 401 → login).
- Pages: `index.tsx` renders; `operations.ts` holds hooks, data fetching and logic.
- Shared components in `src/components` (admin-web `Button` and `Card`, `LineTable`, `TaskList`, chips, `PageHeader`).
- Colours and type scale from `src/theme` / `src/styles` (copied from admin-web); every route has a role guard in `src/routes.tsx`.

## Commands

```bash
npm run dev      # http://localhost:5180, proxies /api to http://localhost:8030
npm run build    # type-check + production build
```

The API base URL can be set at deploy time in `public/config.js` (`window.__RUNTIME_CONFIG__.VITE_API_BASE_URL`).

## Screens

| Route | Who | |
| --- | --- | --- |
| `/home` | exec, RM, CS | Newly assigned (P0→P3), tasks due, action required, quiet lines |
| `/team` | manager, head of RM | Escalations, pipeline by waiting party, people, stalled lines |
| `/admin` | Administrator | Company-wide counts and tiles |
| `/pipeline`, `/opportunities`, `/accounts` | all | Scoped by the My team / My own book / Company-wide switch |
| `/lines/:id` | all | The product-line workspace: stage track, next action, Overview · RFQ & quotes · Tickets · Activity · Tasks · Manage |
| `/tasks`, `/search` | all | |
| `/masters` | admin, managers | Task configurator, working calendar, thresholds, reference lists |
