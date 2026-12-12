# Urology Proc Doc — Epic SmartForm Mock

Interactive **Epic Procedure Documentation** lookalike for urology office procedures. Built so Michael Gorin, M.D. can hand a visual/spec mock to an Epic builder (no Epic Builder access required).

## Quick start

```bash
npm install
npm run dev
```

- App: [http://127.0.0.1:8787/](http://127.0.0.1:8787/)
- Sticky review: [http://127.0.0.1:8787/review.html](http://127.0.0.1:8787/review.html)

## What’s included

| Area | Location |
|------|----------|
| Epic-styled NoteWriter UI | `public/` |
| Clinical SmartForm data (65+ procedures) | `public/js/data.js` |
| Sticky-note feedback overlay | `public/js/sticky-notes.js` |
| Workers API + KV persistence | `src/index.js`, `wrangler.jsonc` |
| Deploy steps | [`docs/deploy.md`](docs/deploy.md) |

## Tester feedback

Use **+ Sticky note** on the mock to pin comments on fields/areas. Notes persist in Workers KV and appear on `/review.html` for Michael’s review.

## Deploy

See [`docs/deploy.md`](docs/deploy.md). Create a KV namespace, paste its id into `wrangler.jsonc`, then `npm run deploy`.
