# em's gallery of photos

Next.js (App Router) frontend for the ESV Film Photos gallery. Content is served
from a Strapi 5 backend (`../backend`) with images on AWS S3 / CloudFront.

## Setup

```bash
pnpm install
cp .env.example .env   # then fill in the values
pnpm dev
```

### Environment variables

Validated once at startup in `lib/env.ts` (the app won't boot if any are missing):

| Variable            | Description                                                        |
| ------------------- | ------------------------------------------------------------------ |
| `STRAPI_HOST`       | Base URL of the Strapi backend (e.g. `http://localhost:1337`)      |
| `STRAPI_TOKEN`      | Strapi API token used to read content                             |
| `REVALIDATE_SECRET` | Shared secret guarding the on-demand revalidation route (below)    |

Generate a secret with `openssl rand -hex 32`. Set the same value in Strapi's
webhook URL and in the deploy environment (e.g. Vercel project settings).

## Content caching & revalidation

Strapi responses are fetched with the cache tag `strapi` (see `lib/strapi-query.ts`),
so pages are cached indefinitely until that tag is revalidated. Revalidation is
on-demand via the route handler at `app/api/revalidate/route.ts`:

```
POST /api/revalidate?secret=<REVALIDATE_SECRET>
```

It returns `401` on a missing/invalid secret and `200 {"revalidated":true}` on success,
calling `revalidateTag("strapi")` to refresh all Strapi-backed pages.

### Configure the Strapi publish webhook

So published content appears without a redeploy, point a Strapi webhook at the route:

1. In the Strapi admin, go to **Settings → Webhooks → Create new webhook**.
2. **Name:** `Revalidate frontend` (anything).
3. **URL:** `https://<your-frontend-domain>/api/revalidate?secret=<REVALIDATE_SECRET>`
   - Use the same `REVALIDATE_SECRET` value configured in the frontend's environment.
4. **Method:** `POST`.
5. **Events:** enable the **Entry** events you care about — typically
   **Publish** and **Unpublish** (add **Create / Update / Delete** if you want
   draft-stage edits reflected too).
6. **Save**, then use **Trigger** to test — the frontend should respond `200`.

After publishing or unpublishing a collection in Strapi, the gallery updates on the
next request without a rebuild.

> Local testing: with the dev/prod server running, you can simulate the webhook with
> `curl -X POST "http://localhost:3000/api/revalidate?secret=$REVALIDATE_SECRET"`.

## Scripts

| Script         | Description                              |
| -------------- | ---------------------------------------- |
| `pnpm dev`     | Start the dev server (Turbopack)         |
| `pnpm build`   | Production build                         |
| `pnpm start`   | Serve the production build               |
| `pnpm lint`    | Run ESLint                               |
| `pnpm killport`| Free port 3000 (`fuser -k 3000/tcp`)     |
