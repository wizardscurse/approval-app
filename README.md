# Approval App

A small, **editable** sample business app whose backend is **platform workflows** —
there is no custom server. The Vite dev server proxies `/api/*` to the PT engine
and injects an M2M Bearer token server-side.

This folder is **standalone**: it runs on its own (`npm` or `docker compose`) and
talks to a **remote** PT engine. You do not need the rest of the training kit.

## How it works

- The "backend" is two seeded, published workflows on the PT engine:
  - `Lab4_ApprovalAppSubmit` — INSERT a request, branch on amount, optionally wait
    for a human decision, UPDATE status, return the row.
  - `Lab4_ApprovalAppList` — SELECT all rows.
- The frontend (this app) calls those workflows over the platform's **lean** HTTP
  API, all same-origin under `/api/...`.
- `vite.config.ts` is the only "server" code — and it is config, not a business
  backend. It:
  1. Proxies `/api/*` → `PLATFORM_API_URL` (same-origin, so the browser is not
     blocked by CORS).
  2. Mints + caches an M2M Bearer (`client_credentials`) and injects
     `Authorization: Bearer …` on every proxied request. The `client_secret`
     lives in `process.env` on the Node side and is **never** imported into
     `src/`, so it never reaches the browser bundle.

## Prereqs

- **Corporate VPN connected** — the PT engine is internal-only.
- `cp .env.example .env`. The training M2M secret is already prefilled, so the app
  runs as-is. (`.env` is gitignored — keep any edits local.)

## Run it

`make help` lists every target. The two run paths:

```bash
make dev     # npm: scaffold .env + install + start the dev server
make up      # docker: build + start in the background (docker compose)
```

Both scaffold `.env` from `.env.example` on first run (secret prefilled).
Then open `http://localhost:5173` (or your `APPROVAL_WEB_PORT`). Source is
bind-mounted under Docker, so edits hot-reload.

Without `make`, the same steps are:

```bash
cp .env.example .env
npm install && npm run dev # …or: docker compose up -d
```

Docker helpers: `make logs` (tail), `make down` (stop), `make restart`, `make clean`.

## FE → workflow call map

| Action | Call (same-origin, proxied) | Returns |
|---|---|---|
| Submit | `POST /api/workflows/Lab4_ApprovalAppSubmit/execute/lean` `{input:{amount,requester}}` | auto: the row; needs-approval: `{}` + `X-Execution-Id` header |
| List / History | `POST /api/workflows/Lab4_ApprovalAppList/execute/lean` `{input:{}}` | `{rows:[…]}` |
| Approve / Reject | `POST /api/executions/{executionId}/AwaitApproval/lean` `{decision:"approved"\|"rejected"}` | the updated row |

`amount > 1000` needs approval (lands in **Approvals**); `amount ≤ 1000` is
auto-approved synchronously.

## Files

- `vite.config.ts` — dev-server proxy + M2M Bearer injection (the only server code).
- `Makefile` — `make help` / `make dev` (npm) / `make up` (docker) shortcuts.
- `docker-compose.yml` — single `approval-web` service (docker path).
- `.env.example` — copy to `.env` and fill the secret.
- `src/api.ts` — typed fetch helpers (`submit`, `list`, `decide`).
- `src/pages/SubmitPage.tsx` — submit form.
- `src/pages/ApprovalsPage.tsx` — pending requests + Approve/Reject.
- `src/pages/HistoryPage.tsx` — all requests with status badges.
