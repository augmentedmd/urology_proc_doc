# Deploy — Urology Proc Doc (Cloudflare Workers)

## Stack

- **Workers + Static Assets** (`public/`) for the Epic-lookalike UI
- **Workers KV** (`NOTES`) for sticky-note feedback persistence
- API routes under `/api/*` handled by `src/index.js`

## Prerequisites

- Cloudflare account
- Node 18+
- Logged in: `npx wrangler login`

## One-time setup

```bash
npm install
npx wrangler kv namespace create NOTES
```

Copy the returned namespace `id` into `wrangler.jsonc` → `kv_namespaces[0].id`.

## Local development

```bash
npm run dev
```

Open the printed `http://127.0.0.1:8787` URL.

- Mock: `/`
- Suggestion review: `/review.html`
- Health: `/api/health`

Local KV is simulated by Wrangler (data survives the local session under `.wrangler/`).

## Deploy

```bash
npm run deploy
```

Optional dry-run:

```bash
npm run dry-run
```

After deploy, share the `*.workers.dev` URL (or custom domain) with testers. Sticky notes persist in the bound KV namespace across reloads and users.

## Sticky note API

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/notes` | List all suggestions |
| POST | `/api/notes` | Create note `{ text, author?, anchor, clientId? }` |
| PUT | `/api/notes/:id` | Update text/author/anchor |
| DELETE | `/api/notes/:id` | Remove note |

Anchor fields: `pane`, `procedureCode`, `procedureName`, `fieldId`, `fieldLabel`, `section`, `xPct`, `yPct`.
