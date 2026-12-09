# LiU Tentor (React)

React rewrite of [liutentor.se](https://liutentor.se) — find and study old exams from Linköping University.

## Stack

- Vite + React + TypeScript
- [shadcn/ui](https://ui.shadcn.com) (Radix, Nova preset) for components in `src/components/ui`, with app-level compositions in `src/components/shared`
- Tailwind CSS v4 for layout and styling, with the shadcn color tokens in `src/index.css`
- TanStack Router (file-based routes in `src/routes`) + TanStack Query for server data
- Zustand for client state (always read through selectors)
- [EmbedPDF](https://www.embedpdf.com) for PDF rendering
- Supabase for auth and user data
- Netlify Functions for upload and feedback (`netlify/functions`)

## Development

```sh
cp .env.example .env   # fill in values
bun install
bun run dev               # http://localhost:5173
```

Keep the default port: the AI chat service only allows `localhost:5173` (and the production origin).

`bun run dev` also serves the Netlify Functions (`/api/upload`, `/api/feedback`) and proxies the Rust exam
API under `/api/go`, so no Netlify CLI is needed.

Other scripts: `bun run build`, `bun run preview`, `bun run lint`.

## Environment

| Variable                                        | Used by              | Notes                                                          |
| ----------------------------------------------- | -------------------- | -------------------------------------------------------------- |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_KEY`        | client, functions    | Public anon key                                                |
| `VITE_AI_API_URL`                               | client               | Optional; defaults to the Cloud Run chat service               |
| `VITE_GA_ID`                                    | client               | GA4 measurement ID; loaded only after analytics consent        |
| `GO_API_URL`                                    | dev proxy            | Optional; overrides dev proxy and sitemap exam API             |
| `RESEND_API_KEY`, `UPLOAD_NOTIFICATION_TO`      | upload function      | Without them uploads still work, the email is skipped          |
| `UPLOAD_NOTIFICATION_FROM`, `UPLOAD_REVIEW_URL` | upload function      | Optional overrides                                             |
| `REVALIDATE_SECRET`                             | sitemap revalidation | Optional replacement for the existing `NUXT_REVALIDATE_SECRET` |
| `NETLIFY_PURGE_API_TOKEN`                       | sitemap revalidation | Used with Netlify's automatic `SITE_ID`                        |

## Deploy

Netlify builds with `bun run build` and publishes `dist` (see `netlify.toml`):

- `/api/go/*` is rewritten to the Rust exam service.
- `/api/upload` and `/api/feedback` are Netlify Functions.
- Every other path falls back to `index.html`.

The AI chat service allows requests from `liutentor.se`; add preview domains to its CORS list to use
chat on deploy previews.

The existing Netlify project can be reused for the React rewrite, preserving its domain and project
settings. Add `VITE_SUPABASE_URL`, `VITE_SUPABASE_KEY`, and `VITE_GA_ID` alongside the old `NUXT_*`
variables before switching the connected repository or base directory. `NUXT_RESEND_API_KEY` and
`NUXT_REVALIDATE_SECRET` remain supported during the migration. Once the React production deploy is verified, remove the old variables after confirming
`RESEND_API_KEY` and `REVALIDATE_SECRET` are set. The `NUXT_PUBLIC_*` variables
are unused by this project, including the old Clarity ID.

SEO metadata is added both during client navigation and to initial HTML responses by the Netlify edge
function. `/sitemap.xml` is generated from the Rust course API and cached on Netlify's CDN.
