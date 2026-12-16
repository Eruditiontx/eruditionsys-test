# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository layout

Three separate npm projects, each with its own `package.json` and lockfile. Install all three:

- `/` (root): shared tooling only (ESLint, Prettier, Vitest, Playwright). Runs the unit tests for `backend/` and `frontend/`, and the E2E tests in `e2e/`.
- `backend/`: Express 4 + Sequelize over SQLite.
- `frontend/`: Next.js 14 (App Router) + next-intl + HeroUI.
- `docs/`: Docusaurus site for the public docs. Excluded from lint and tests.

## Commands

Install: `npm install` in the root, `backend/`, and `frontend/` (CI uses `npm ci`). Node 20 is required: on Node 18 `npm run migrate` and `npm run dev` in `backend/` fail on the ES-module migrations and on tsoa.

Development (two servers):
- Backend: `cd backend && npm run migrate && npm run dev`, listens on port 8001. `dev` runs `npm run spec` first, then watches with nodemon (a second nodemon reruns `spec` when `controllers/` or `openapi/` change).
- Frontend: `cd frontend && npm run dev`, listens on port 8000.
- Other backend scripts: `npm run seed` (demo data), `npm run drop` (undo all migrations).

Tests:
- Unit tests: `npx vitest run` from the root. Bare `npm test` starts watch mode.
- One file: `npx vitest run backend/routes/members/delete.test.js`
- One test by name: `npx vitest run -t "name"` (add a file path to narrow it).
- Coverage: `npm run coverage`.
- Backend route tests come in two styles. Older ones mock the models and middleware with `vi.mock` (for example `routes/members/delete.test.js`). Access-control tests run the real middleware against an in-memory SQLite database: `createTestDatabase()` in `backend/testUtils/database.js` applies every migration, `bearerFor(userId)` signs a token, and `testUtils/fixtures.js` builds users, projects and cases. Prefer the second style for anything about permissions or data integrity.
- E2E (non-Docker): `npx playwright install --with-deps`, then `npm run e2e:dev`. This builds and starts both servers via `playwright.dev.config.ts`, or reuses whatever already listens on 8000/8001 outside CI. It uses `backend/database/database.sqlite`, the same file as `npm run dev`. `first-user-signup.spec.ts` (Chromium only) signs up `user1@example.com` and expects the new project to get ID 1, so it needs an empty database. For one spec: `npx playwright test e2e/not-demo-mode.spec.ts --config playwright.dev.config.ts`.
- E2E (Docker): `docker-compose up --build`, then `npm run e2e:docker`. It targets `http://localhost:${HOST_PORT:-8000}`. If host port 8000 is taken, start the container with `HOST_PORT=8080 FRONTEND_ORIGIN=http://localhost:8080 docker-compose up --build` and run the tests with the same `HOST_PORT`.

Lint and format:
- `npm run lint` from the root (ESLint covers the whole repo, and is what CI runs). `npm run lint` in `frontend/` (`next lint`) does not start: Next 14 passes options that the installed ESLint 9 rejects.
- `npm run format:check` / `npm run format`. Prettier only covers `frontend/` and `backend/` `.ts/.js/.json`, not `e2e/`.

Build:
- Backend: `cd backend && npm run build` (tsoa, then tsc, then copies `public/swagger.json` into `dist/`). `npm start` runs `dist/index.js`.
- Frontend: `cd frontend && npm run build`.

## Backend architecture

- `backend/server.ts` builds the Express app and is the only place routes are registered. Every route file default-exports a factory, `export default function (sequelize) { router.get(...); return router; }`, and each is mounted by hand with `app.use('/resource', factory(sequelize))`. Adding an endpoint means adding a file and a mount line in `server.ts`. Nothing is auto-discovered.
- In every route file `const router = express.Router()` sits at module scope, outside the factory. Calling a factory twice registers its handlers twice on the same router, and the first set wins. A test file must therefore build its app once (`beforeAll`), not per test.
- Layout: `routes/<resource>/<action>.js` (for example `routes/cases/edit.js`), `models/` (Sequelize models, each defined through `defineX(sequelize, DataTypes)`), `migrations/` and `seeders/` (sequelize-cli), `middleware/`, and `config/`.
- tsoa is used only for `controllers/` (currently `HealthController` and `IndexController`). `tsoa spec-and-routes` generates `backend/routes.ts`, which `server.ts` imports, and `public/swagger.json`, which serves `/api-docs`. Both are generated and gitignored, so run `npm run spec` (or `npm run build`) in `backend/` before a server can start from a clean checkout. The unit tests do not need them.
- The Express routers in `routes/` are documented by hand in `backend/openapi/<resource>.js` (plain objects with `paths`, `components`, `tags`, listed in `openapi/index.js`). `npm run spec` runs tsoa and then `scripts/mergeOpenapi.js`, which merges those fragments into `public/swagger.json`. `scripts/mergeOpenapi.test.js` reads the mounts from `server.ts` and fails when the fragments and the mounted routes disagree, so a new or changed endpoint needs its fragment updated. Fragments describe what the handlers do today, including error bodies; keep them in step when behavior changes.
- Authorization is middleware, built by factories that take `sequelize`:
  - `middleware/auth.js`: `verifySignedIn` (JWT Bearer token from the `Authorization` header, sets `req.userId`) and `verifyAdmin` (global role).
  - `middleware/verifyEditable.js`: write access, named `verifyProject<Role>From<X>Id` (plus `verifyProjectOwner`). Each resolves the project from the route params or query, or from the folder, case, run, or commentable record, then checks the caller's role on it.
  - `middleware/verifyVisible.js`: read access, `verifyProjectVisibleFrom<X>Id`. A public project (`isPublic`) is readable by any signed-in user; a private one only by its owner and members.
  - `middleware/verifyAttachment.js`: the same checks for attachment routes, resolved through the parent case.
- These middleware only check the one project named by the request. A route that also takes IDs in the body (folder to move to, case IDs for bulk operations, run cases) must check that those records belong to the same project, using the helpers in `middleware/caseOwnership.js`. `routes/bodyOwnership.test.js` and `routes/cases/bulkAccess.test.js` cover this. Also pick the fields a client may write explicitly (see `editableFields` in `routes/cases/edit.js`) instead of passing `req.body` to `update`.
- Roles are stored as integers, which are indexes into the arrays in `routes/users/authSettings.js`. Global roles are `administrator` (0) and `user` (1). Project roles are `manager`, `developer`, and `reporter`. The project owner is `projects.userId` and is checked separately from membership. Read `docs/docs/usage/roles.md` for the full permission matrix.
- Enum-like columns (priority, type, run status, and so on) are stored as integer indexes too. The label arrays are in `backend/config/enums.js` and must stay in the same order as `frontend/config/selection.ts`.
- Schema changes need both a migration in `migrations/` and the matching field in `models/`. There is no `sync()`; tests and production both build the schema from the migrations. Do not use `queryInterface.changeColumn` on `cases` (or any table with foreign keys or indexes): on SQLite it rebuilds the table and drops `AUTOINCREMENT`, `ON DELETE CASCADE` and the indexes. Swap the column with `ALTER TABLE` statements instead, as `20261215000000-widen-defect-title.js` does.
- A case has a user-assigned `testCaseId` (for example `LOGIN-001`), unique per project and nullable for cases that were never saved from the case page. The rules are in `backend/config/testCaseId.js` and are duplicated in `frontend/utils/testCaseId.ts`; change both together. `PUT /cases/:caseId` sets it only while the case has none, and `PUT /cases/:caseId/testcaseid` is the only way to change it afterwards.
- Defects are rows of `defects` (`caseId`, `defectTitle`, `defectSteps`, `severity`, `defectPriority`, `reporter`, `assignee`, `buildVersion`, `status`, `environment`, `area`); a case can have many and they are deleted with it. `routes/defects/` serves them: `GET /defects?projectId&testCaseId` (the List Defects search: `testCaseId` is the numeric `cases.id`, not `LOGIN-001`; optional filters are whole-value and case-insensitive; 24 rows a page; each row carries `caseTitle` and `defectTitle`), `GET|PUT|DELETE /defects/:defectId`, `POST /defects?caseId` and `GET /defects/options`. Routes on `:defectId` put `loadDefect` (`middleware/defectCase.js`) before the `...FromCaseId` role checks.
- The rules and option lists of a defect are in `backend/config/defect.js` and duplicated in `frontend/utils/defect.ts`; change both together. The lists are also rows of `defectOptions` (seeded by its migration), which the dropdowns of the List Defects and Update Defect pages load through `GET /defects/options`, so a new value needs a migration as well. Every field is required. `defectTitle` has no maximum length in the backend (the column is `TEXT`); the 100 in `defectMaxLengths` only limits the title box of the case page.
- The "Create Defect" section of the case page still works through the case: `GET /cases/:caseId` adds the values of the newest defect of the case to the case (nulls when it has none), and `PUT /cases/:caseId` with defect values updates that newest defect or creates the first one, all values together or not at all. Clones start without defects.
- Backend config is read from environment variables in `config/config.js`. `DATABASE_PATH` controls the SQLite file, and the default `SECRET_KEY` is a development placeholder. OIDC sign-in (`routes/users/oidc.js`, mounted before the other `/users` routes) is enabled by `OIDC_ISSUER`, `OIDC_CLIENT_ID` and `OIDC_CLIENT_SECRET`; see `docs/docs/getstarted/oidc.md`.
- Env files: `npm run dev` and `npm start` load `backend/.env` if it exists. The root `.env` (gitignored) is read only by docker-compose. `frontend/.env` can set `NEXT_PUBLIC_IS_DEMO=true`, which switches the UI to demo mode; that is separate from the backend's `IS_DEMO`, which only seeds data.
- The first user to sign up becomes the administrator; everyone after that gets the `user` role.
- Global rate limit: 1000 requests per hour per IP, applied to every route.

## Frontend architecture

- Routes live under `frontend/src/app/[locale]/`, with locale always in the URL (`de`, `en`, `pt-BR`, `zh-CN`, `ja`). `frontend/src/middleware.ts` handles locale routing, and `frontend/src/i18n/routing.ts` holds the locale list.
- Data access is in per-feature modules, for example `frontend/utils/*Control.ts` and `app/.../projects/[projectId]/members/membersControl.ts`. They call the backend with `fetch` and a token from `frontend/utils/token.ts` (`TokenProvider.tsx`). The API origin comes from `frontend/config/config.ts`: on the client it is `NEXT_PUBLIC_BACKEND_ORIGIN` or the relative `/api`, and during SSR in production it is `localhost:$PORT$API_PATH`.
- UI strings are in `frontend/messages/*.json`. `messages/strings.test.ts` requires every locale to have exactly the same keys as `en.json`, so a new string must be added to all five files.
- Frontend tests are colocated with their source (`*.test.ts`). The root Vitest config maps `@` to `frontend/`.
- The case page is `projects/[projectId]/folders/[folderId]/cases/[caseId]/CaseEditor.tsx`. Its single Update button sends the whole `CaseType` object with `updateCase` (`PUT /cases/:caseId`), then saves steps and tags through their own endpoints; attachments upload on their own. A new case field therefore touches the migration, `models/cases.js`, `editableFields` in `routes/cases/edit.js`, `openapi/cases.js` and `openapi/components.js`, `frontend/types/case.ts`, `CaseEditor.tsx`, and all five message files. `routes/cases/clone.js` and `routes/folders/clone.js` copy every case column except the ones they reset, so check them too.
- The left navigation of a project is `projects/[projectId]/Sidebar.tsx`; "List Defects" is its last item and must stay last. `projects/[projectId]/defects/` holds the List Defects page (`ListDefectsPage.tsx`) and, under `[defectId]/`, the Update Defect page. The search (filters and page) lives in the query string of the list URL and is carried on the link to Update Defect, which is how Cancel, X and a delete return to the same results. The rules that need no browser (digits-only boxes, when Search is enabled, the query, pagination buttons) are in `frontend/utils/defectList.ts`; `e2e/list-defects.spec.ts` covers the rest in a browser and seeds its own user and project through the API.
- The pane of a case in a run is `projects/[projectId]/runs/[runId]/cases/[caseId]/DetailPane.tsx`, with the tabs Test case detail, Comments, History and Create Defect (`?tab=comments|history|createDefect` selects one). Its strings are `RunDetailMessages`, built in the sibling `page.tsx` from the `Run` namespace. The Create Defect tab (`RunCaseDefect.tsx`) adds a defect to the case with `POST /defects?caseId=` on every submit; that needs the developer role and is refused while the case has no test case ID. Its title is not typed: `defectTitleOfCase` in `utils/defect.ts` builds it from the ID, test case ID and title of the case. It reports missing fields as text above the buttons, because a toast covers the buttons in that narrow pane.

## Production and Docker

- The `Dockerfile` builds frontend (standalone output) and backend (`dist/`). `entrypoint.js` is the runtime. It runs `sequelize-cli db:migrate`, seeds when `IS_DEMO=true`, mounts the backend under `API_PATH`, and serves everything else through Next.js. This gives one process and one port (8000 in the container; the host port is `HOST_PORT` in `docker-compose.yaml`, default 8000). docker-compose 1.29 cannot nest defaults, so `FRONTEND_ORIGIN` does not follow `HOST_PORT` and must be set alongside it. The port is published on `HOST_BIND` (default `127.0.0.1`). `BASE_PATH` (build arg, e.g. `/test`) sets Next's `basePath` and `Config.basePath`; with it, set `API_PATH=/test/api` too and have the proxy forward the prefix unstripped (see README).
- To update a running deployment, follow "Updating a running deployment" in `README.md`: back up the database, `docker-compose build`, `docker-compose down`, `docker-compose up -d`. With docker-compose 1.29, `up -d` without `down` fails and leaves the app offline. Never pass `-v` to `down`: it deletes the database volume. To try a build without touching the live one, `docker build -t <other tag> .` and run it on another port; `docker-compose build` retags `unittcms:latest`.
- Case attachments are stored in `backend/storage/attachments` (`getAttachmentsDir()` in `backend/config/storage.js`, overridable with `ATTACHMENTS_DIR`) and are only served through the authenticated `/attachments/download/:id` route. `backend/public/` is served by `express.static` with no permission check, so only avatars (`public/uploads/avatars`) belong there. Both directories are bind-mounted in `docker-compose.yaml`.
- `API_PATH` is a build argument. The Dockerfile rewrites `spec.basePath` in `backend/tsoa.json` with `jq` at build time, so changing it means rebuilding the image.
- The runtime layout (`backend/node_modules/express` imported from `entrypoint.js`, `backend/config` and `migrations` copied as-is) is what makes the single-process setup work. Check it if you change Docker or the file layout.

## CI

`.github/workflows/ci.yml` (Node 20) runs on push and PR to `main`/`develop`: root `format:check`, `lint`, and `test`, then a frontend build. `e2e.yml` runs Playwright against Docker and against the dev servers, on PRs only. Run `npm run format:check` and `npm run lint` before committing, since CI fails on either.

`prompts/` holds feature request specs written for Claude (plain text, not code). They refer to the live deployment, which is served under the `/test` sub-path (`BASE_PATH=/test`), so a URL such as `/test/en/projects/2/folders/34/cases/3185` maps to the case page above.

`CONTRIBUTING.md` is inherited from upstream (kimatata/unittcms) and says to branch from `develop`. This fork has no `develop` branch: feature branches are cut from `main` and merged back by pull request.
