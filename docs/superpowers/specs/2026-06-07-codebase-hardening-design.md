# Codebase Hardening — Design

Date: 2026-06-07
Status: Approved

## Context

`em-photo-gallery-v2` is a film-photography portfolio: a Strapi 5.4 headless CMS
(`backend/`, SQLite + AWS S3/CloudFront) feeding a Next.js 15 App Router frontend
(`frontend/`). A deep review surfaced correctness, robustness, performance, convention,
and accessibility gaps. This spec covers fixing all of them while preserving the site's
signature scroll-driven `oklch` hue animation and view transitions.

## Decisions (locked)

1. **Slug**: add a real `slug` field in Strapi; backfill existing entries via a bootstrap
   script (no manual re-saving).
2. **Color handoff**: derive the hue deterministically from the collection's index; drop
   the `sessionStorage`/Zustand cross-page handoff entirely.
3. **Testing**: no test infrastructure added; verify via `pnpm lint`, `pnpm build`, and a
   manual dev-server smoke test.
4. **Revalidation**: tag-based caching + an on-demand revalidation API route triggered by
   a Strapi publish webhook.

## Backend (Strapi)

- **Schema** (`backend/src/api/collection/content-types/collection/schema.json`): add
  `slug` attribute — `type: "uid"`, `targetField: "title"`, `required: true`. Strapi
  auto-generates the slug from title in the admin UI for new/edited entries.
- **Backfill** (`backend/src/index.ts` `bootstrap()`): on startup, query all collections
  via the documents API; for any missing a `slug`, generate one from `title` (lowercase,
  spaces/non-alphanumerics → dashes, collapse repeats) and update. Idempotent — entries
  that already have a slug are skipped.

## Data layer (`frontend/lib/`)

- **`lib/env.ts`** (new): Zod-validated, module-level singleton parsing `STRAPI_HOST`,
  `STRAPI_TOKEN`, and `REVALIDATE_SECRET` once at import. Exported getter returns the
  pre-parsed constant (no parse in the function body). Adds the `zod` dependency.
- **`lib/strapi-query.ts`**: remove `cache: "force-cache"`; use `next: { tags: ["strapi"] }`
  for tag-based revalidation. On a non-ok response, read the body (`await res.text()`) and
  throw an error including status + body. Read host/token from `lib/env.ts`.
- **Zod schemas** (co-located in `lib/`): schemas for the Home and Collection Strapi
  responses; parse responses before use. `types.ts` types are inferred via
  `z.infer<typeof Schema>`. `Collection` gains `slug`; image type gains `blurDataURL`.
- **`lib/strapi-helpers.ts`**: select `slug` in `getCollections`; `getCollection` filters
  by `filters[slug][$eq]=<encoded slug>` and returns `null` when no match. Generate
  `blurDataURL` server-side via **plaiceholder** for cover images and collection photos.
  Add a helper returning a collection's index + total count (for color derivation).
- **`lib/colors.ts`** (new): `getCollectionHue(index, total)` reproduces the hue the scroll
  animation produces when that section is snapped into view; derive `backgroundColor`
  (`oklch(40% 50% <hue>)`) and `titleColor` (`oklch(98% 40% <hue>)`).
- **Delete `lib/store.ts`** (Zustand store no longer needed). Remove `zustand` dependency.

## Routing / pages

- Collection links use `collection.slug` instead of `collection.title`.
- `app/[slug]/page.tsx`: when `getCollection` returns `null`, call `notFound()`.
- Add `app/[slug]/not-found.tsx`, `app/error.tsx`, `app/loading.tsx` boundary files.
- Add `app/api/revalidate/route.ts`: `POST` handler that checks a shared secret
  (`REVALIDATE_SECRET`, via header or query) and calls `revalidateTag("strapi")`. Returns
  401 on bad secret. Document the Strapi-admin webhook setup (URL + secret) in the spec /
  a short note.

## Components

Convert regular components to **named exports** with explicit return types. Next.js
special files (`page`, `layout`, `error`, `not-found`, `loading`) keep default exports per
framework requirement; route handlers export named `GET`/`POST`.

- **`collection-section.tsx`**: remove the `console.log` and the Zustand store writes; use
  `key={collection.id}` in the parent map; the live scroll hue animation (CSS) stays.
- **`collection-gallery.tsx`**: receive server-derived `backgroundColor`/`titleColor` as
  props; replace click-zone `<div onClick>` elements with real `<button>`s (focusable,
  labelled); add keyboard navigation (←/→ to navigate, Esc to close the lightbox); use
  `placeholder="blur"` with `blurDataURL`; meaningful `alt` text (`${title} — photo N`).
- **`collections-container.tsx`**: `key={collection.id}`.
- Fix uncommitted `components/ui/dialog.tsx`: `bg-opacity-60` → `bg-background/60` (keep
  `backdrop-blur-sm`).

## Config / dependencies

- Remove dead Tailwind v4 cruft: drop `@tailwindcss/postcss@4.0.0-beta.2` from devDeps and
  remove the `@theme {}` block in `globals.css`. Keep `@property --hue`, the `hue-cycle`
  keyframes, and the scroll-timeline animation — that is the core aesthetic.
- Bump `@types/react` and `@types/react-dom` to `^19` to match React 19.
- Move `framer-motion` off `12.0.0-alpha.1` to the latest stable release compatible with
  React 19.
- Add `zod`; remove `zustand`.

## Error handling

- Strapi fetch failures throw with status + body; surfaced by `app/error.tsx`.
- Unknown slug → `notFound()` → `app/[slug]/not-found.tsx`.
- `getCollection` guards against missing `coverImage`/`collectionPhotos` before ordering.
- Revalidation route returns 401 on bad/absent secret.

## Verification

- `pnpm lint` clean.
- `pnpm build` succeeds.
- Dev-server smoke test: home renders + animates; a collection page renders with correct
  derived colors; a **deep-linked** collection (no prior navigation) renders correct
  colors (not blank); an unknown slug returns the 404 page.

## Out of scope

- Migrating SQLite → managed Postgres for production.
- Locking down Strapi CORS origins for production.
- E2E/component test suites.
- Unrelated refactors beyond the findings above.
