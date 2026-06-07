# Codebase Hardening Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the correctness, robustness, performance, convention, and accessibility issues found in the review while preserving the scroll-driven `oklch` hue animation and view transitions.

**Architecture:** Strapi gains a real `slug` field (backfilled on bootstrap). The frontend data layer becomes a Zod-validated, tag-cached, env-singleton-backed module; collection page colors are derived deterministically from the collection's index instead of a `sessionStorage` handoff; components become named exports with explicit return types, accessible controls, and blur placeholders.

**Tech Stack:** Strapi 5.4, Next.js 15 App Router, React 19, TypeScript (strict), Tailwind v3, Zod, plaiceholder, Framer Motion.

**Testing note:** Per project decision, no unit-test infrastructure is added. Each task is verified with `pnpm lint`, `pnpm build`, and/or a dev-server smoke test, then committed.

**Working directory:** All `pnpm` commands run from `frontend/` unless stated. Branch: `feature/codebase-hardening`.

---

## File Structure

**Backend**
- Modify `backend/src/api/collection/content-types/collection/schema.json` — add `slug` uid field.
- Modify `backend/src/index.ts` — bootstrap slug backfill.

**Frontend `lib/`**
- Create `lib/env.ts` — Zod env singleton.
- Create `lib/colors.ts` — hue/color derivation.
- Create `lib/schemas.ts` — Zod schemas for Strapi responses; inferred types.
- Modify `lib/types.ts` — re-export inferred types (+ `slug`, `blurDataURL`).
- Modify `lib/strapi-query.ts` — tag caching, error body, env.
- Modify `lib/strapi-helpers.ts` — slug lookup, blur, index/total, null guards.
- Delete `lib/store.ts`.

**Frontend `app/`**
- Modify `app/[slug]/page.tsx` — `notFound()` on null, derived colors.
- Create `app/[slug]/not-found.tsx`, `app/error.tsx`, `app/loading.tsx`.
- Create `app/api/revalidate/route.ts`.
- Modify components (named exports, a11y, colors, blur, keys).
- Modify `app/globals.css` — drop dead `@theme` block.

**Frontend config**
- Modify `frontend/package.json` (deps) + `frontend/components/ui/dialog.tsx`.
- Create `frontend/.env.example`.

---

## Task 1: Backend — add `slug` field + backfill

**Files:**
- Modify: `backend/src/api/collection/content-types/collection/schema.json`
- Modify: `backend/src/index.ts`

- [ ] **Step 1: Add the `slug` attribute to the schema**

In `backend/src/api/collection/content-types/collection/schema.json`, add to the `attributes` object (alongside `title`):

```json
"slug": {
  "type": "uid",
  "targetField": "title",
  "required": true
}
```

- [ ] **Step 2: Implement the bootstrap backfill**

Replace the contents of `backend/src/index.ts` with:

```ts
import type { Core } from '@strapi/strapi';

function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export default {
  register(/* { strapi }: { strapi: Core.Strapi } */) {},

  async bootstrap({ strapi }: { strapi: Core.Strapi }) {
    const collections = await strapi.documents('api::collection.collection').findMany({
      fields: ['title', 'slug'],
      status: 'draft',
    });

    for (const collection of collections) {
      if (collection.slug) continue;
      const slug = slugify(collection.title ?? '');
      if (!slug) continue;
      await strapi.documents('api::collection.collection').update({
        documentId: collection.documentId,
        data: { slug },
      });
      strapi.log.info(`Backfilled slug "${slug}" for collection "${collection.title}"`);
    }
  },
};
```

- [ ] **Step 3: Verify the backend boots and backfills**

Run (from `backend/`): `pnpm build`
Expected: build succeeds (TypeScript compiles).

Then start the server once: `pnpm develop` (Ctrl-C after it logs "Welcome back!"). Watch for `Backfilled slug ...` lines on first run for existing collections; confirm no startup errors.

- [ ] **Step 4: Commit**

```bash
git add backend/src/api/collection/content-types/collection/schema.json backend/src/index.ts
git commit -m "feat(backend): add slug field to collection with bootstrap backfill"
```

---

## Task 2: Frontend dependencies + Tailwind/dialog cleanup

**Files:**
- Modify: `frontend/package.json` (via pnpm)
- Modify: `frontend/app/globals.css`
- Modify: `frontend/components/ui/dialog.tsx`

- [ ] **Step 1: Update dependencies**

Run (from `frontend/`):

```bash
pnpm add zod
pnpm add framer-motion@latest
pnpm remove zustand
pnpm remove -D @tailwindcss/postcss
pnpm add -D @types/react@^19 @types/react-dom@^19
```

Expected: installs succeed; `framer-motion` resolves to a stable (non-alpha) version; `zustand` and `@tailwindcss/postcss` removed.

- [ ] **Step 2: Remove the dead Tailwind v4 `@theme` block**

In `frontend/app/globals.css`, delete these lines (the v4-only `@theme` block — colors already come from `tailwind.config.js`):

```css
@theme {
	--color-background: var(--background);
	--color-foreground: var(--foreground);
}
```

Keep everything else (the `@tailwind` directives, `@property --hue`, `hue-cycle` keyframes, scroll-timeline animation, `@layer base`, cursor classes).

- [ ] **Step 3: Fix the lightbox dialog background**

In `frontend/components/ui/dialog.tsx`, in `DialogContent`'s className, change `bg-opacity-60` to `bg-background/60` (keep `backdrop-blur-sm`). The relevant fragment becomes:

```
gap-4 bg-background/60 backdrop-blur-sm p-6 shadow-lg
```

- [ ] **Step 4: Verify**

Run (from `frontend/`): `pnpm lint`
Expected: no new errors from these files.

- [ ] **Step 5: Commit**

```bash
git add frontend/package.json frontend/pnpm-lock.yaml frontend/app/globals.css frontend/components/ui/dialog.tsx
git commit -m "chore(frontend): align deps and remove dead tailwind v4 config"
```

---

## Task 3: Env singleton (`lib/env.ts`)

**Files:**
- Create: `frontend/lib/env.ts`
- Create: `frontend/.env.example`

- [ ] **Step 1: Create the env singleton**

Create `frontend/lib/env.ts`:

```ts
import { z } from "zod";

const EnvSchema = z.object({
	STRAPI_HOST: z.string().url(),
	STRAPI_TOKEN: z.string().min(1),
	REVALIDATE_SECRET: z.string().min(1),
});

type Env = z.infer<typeof EnvSchema>;

const _env: Env = EnvSchema.parse({
	STRAPI_HOST: process.env.STRAPI_HOST,
	STRAPI_TOKEN: process.env.STRAPI_TOKEN,
	REVALIDATE_SECRET: process.env.REVALIDATE_SECRET,
});

export function getEnv(): Env {
	return _env;
}
```

- [ ] **Step 2: Create the example env file**

Create `frontend/.env.example`:

```
STRAPI_HOST=http://localhost:1337
STRAPI_TOKEN=your-strapi-api-token
REVALIDATE_SECRET=generate-a-long-random-string
```

- [ ] **Step 3: Add `REVALIDATE_SECRET` to the real env**

Append `REVALIDATE_SECRET=<a long random string>` to `frontend/.env` (gitignored). Use `openssl rand -hex 32` to generate one.

- [ ] **Step 4: Commit**

```bash
git add frontend/lib/env.ts frontend/.env.example
git commit -m "feat(frontend): add zod-validated env singleton"
```

---

## Task 4: Zod schemas + inferred types

**Files:**
- Create: `frontend/lib/schemas.ts`
- Modify: `frontend/lib/types.ts`

- [ ] **Step 1: Create the schemas**

Create `frontend/lib/schemas.ts`:

```ts
import { z } from "zod";

export const CollectionImageSchema = z.object({
	id: z.number(),
	documentId: z.string(),
	url: z.string(),
});

export const CollectionListItemSchema = z.object({
	id: z.number(),
	documentId: z.string(),
	title: z.string(),
	slug: z.string(),
	coverImage: CollectionImageSchema,
});

export const CollectionDetailSchema = CollectionListItemSchema.extend({
	collectionPhotos: z.array(CollectionImageSchema),
});

export const HomeSchema = z.object({
	title: z.string(),
	subtitle: z.string(),
});

export const StrapiCollectionListSchema = z.object({
	data: z.array(CollectionListItemSchema),
});

export const StrapiCollectionDetailSchema = z.object({
	data: z.array(CollectionDetailSchema),
});

export const StrapiHomeSchema = z.object({
	data: HomeSchema,
});
```

- [ ] **Step 2: Re-define `types.ts` from inferred schemas + view types**

Replace the contents of `frontend/lib/types.ts` with:

```ts
import { z } from "zod";
import {
	CollectionImageSchema,
	CollectionListItemSchema,
	HomeSchema,
} from "./schemas";

export type CollectionImage = z.infer<typeof CollectionImageSchema> & {
	blurDataURL?: string;
};

export type CollectionListItem = z.infer<typeof CollectionListItemSchema> & {
	coverImage: CollectionImage;
};

export type Home = z.infer<typeof HomeSchema>;

export interface CollectionView {
	photos: CollectionImage[];
	backgroundColor: string;
	titleColor: string;
}
```

- [ ] **Step 3: Verify**

Run (from `frontend/`): `pnpm exec tsc --noEmit`
Expected: no errors from `lib/schemas.ts` or `lib/types.ts` (other files may still error until later tasks — that is expected mid-plan).

- [ ] **Step 4: Commit**

```bash
git add frontend/lib/schemas.ts frontend/lib/types.ts
git commit -m "feat(frontend): add zod schemas and inferred types"
```

---

## Task 5: Strapi query layer

**Files:**
- Modify: `frontend/lib/strapi-query.ts`

- [ ] **Step 1: Rewrite the query helper**

Replace the contents of `frontend/lib/strapi-query.ts` with:

```ts
import { getEnv } from "./env";

export async function query(url: string): Promise<unknown> {
	const { STRAPI_HOST, STRAPI_TOKEN } = getEnv();
	const res = await fetch(`${STRAPI_HOST}/api/${url}`, {
		headers: {
			Authorization: `Bearer ${STRAPI_TOKEN}`,
		},
		next: { tags: ["strapi"] },
	});

	if (!res.ok) {
		const body = await res.text();
		throw new Error(`Strapi request failed (${res.status}) for "${url}": ${body}`);
	}

	return res.json();
}
```

- [ ] **Step 2: Verify**

Run (from `frontend/`): `pnpm exec tsc --noEmit`
Expected: no errors from `lib/strapi-query.ts`.

- [ ] **Step 3: Commit**

```bash
git add frontend/lib/strapi-query.ts
git commit -m "refactor(frontend): tag-based caching and error bodies in strapi query"
```

---

## Task 6: Color derivation (`lib/colors.ts`)

**Files:**
- Create: `frontend/lib/colors.ts`

- [ ] **Step 1: Create the color helper**

The home page stacks 1 hero section + N collection sections, each full-viewport with scroll snap. The CSS animates `--hue` from `0.64turn` to `1.64turn` across the full scroll (`animation-timeline: scroll()`). When collection index `i` (0-based, `total` collections) is snapped into view, scroll progress `p = (i + 1) / total`, so `hue = 0.64 + p` turns. Background is `oklch(40% 50% <hue>)` and titles are `oklch(98% 40% <hue>)`.

Create `frontend/lib/colors.ts`:

```ts
const HUE_START_TURN = 0.64;
const HUE_RANGE_TURN = 1.0;

export function getCollectionHueDeg(index: number, total: number): number {
	const safeTotal = total > 0 ? total : 1;
	const progress = (index + 1) / safeTotal;
	const hueTurn = HUE_START_TURN + progress * HUE_RANGE_TURN;
	return hueTurn * 360;
}

export function getCollectionColors(
	index: number,
	total: number
): { backgroundColor: string; titleColor: string } {
	const hue = getCollectionHueDeg(index, total);
	return {
		backgroundColor: `oklch(40% 50% ${hue}deg)`,
		titleColor: `oklch(98% 40% ${hue}deg)`,
	};
}
```

- [ ] **Step 2: Verify**

Run (from `frontend/`): `pnpm exec tsc --noEmit`
Expected: no errors from `lib/colors.ts`.

- [ ] **Step 3: Commit**

```bash
git add frontend/lib/colors.ts
git commit -m "feat(frontend): derive collection colors from index"
```

---

## Task 7: Strapi helpers (slug, blur, view assembly)

**Files:**
- Modify: `frontend/lib/strapi-helpers.ts`
- Delete: `frontend/lib/utils.ts` `orderCollection` (move ordering here) — keep `cn`.
- Modify: `frontend/lib/utils.ts`

- [ ] **Step 1: Trim `utils.ts` to just `cn`**

Replace the contents of `frontend/lib/utils.ts` with:

```ts
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
	return twMerge(clsx(inputs));
}
```

- [ ] **Step 2: Rewrite the helpers**

Replace the contents of `frontend/lib/strapi-helpers.ts` with:

```ts
import { getPlaiceholder } from "plaiceholder";
import { query } from "./strapi-query";
import { getCollectionColors } from "./colors";
import {
	StrapiHomeSchema,
	StrapiCollectionListSchema,
	StrapiCollectionDetailSchema,
} from "./schemas";
import type {
	CollectionImage,
	CollectionListItem,
	CollectionView,
	Home,
} from "./types";

async function withBlur(image: CollectionImage): Promise<CollectionImage> {
	try {
		const res = await fetch(image.url, { next: { tags: ["strapi"] } });
		const buffer = Buffer.from(await res.arrayBuffer());
		const { base64 } = await getPlaiceholder(buffer);
		return { ...image, blurDataURL: base64 };
	} catch {
		return image;
	}
}

export async function getHomeInfo(): Promise<Home> {
	const raw = await query("home");
	return StrapiHomeSchema.parse(raw).data;
}

export async function getCollections(): Promise<CollectionListItem[]> {
	const params =
		"collections?fields[0]=title&fields[1]=slug&populate[coverImage][fields][0]=url";
	const raw = await query(params);
	const { data } = StrapiCollectionListSchema.parse(raw);
	return Promise.all(
		data.map(async (item) => ({
			...item,
			coverImage: await withBlur(item.coverImage),
		}))
	);
}

function orderPhotos(
	coverImage: CollectionImage,
	collectionPhotos: CollectionImage[]
): CollectionImage[] {
	const withoutCover = collectionPhotos.filter(
		(photo) => photo.documentId !== coverImage.documentId
	);
	return [coverImage, ...withoutCover];
}

export async function getCollectionView(
	slug: string
): Promise<CollectionView | null> {
	const collections = await getCollections();
	const index = collections.findIndex((c) => c.slug === slug);
	if (index === -1) return null;

	const params = `collections?filters[slug][$eq]=${encodeURIComponent(
		slug
	)}&populate[coverImage][fields][0]=url&populate[collectionPhotos][fields][0]=url`;
	const raw = await query(params);
	const { data } = StrapiCollectionDetailSchema.parse(raw);
	const detail = data[0];
	if (!detail) return null;

	const ordered = orderPhotos(detail.coverImage, detail.collectionPhotos);
	const photos = await Promise.all(ordered.map(withBlur));
	const { backgroundColor, titleColor } = getCollectionColors(
		index,
		collections.length
	);

	return { photos, backgroundColor, titleColor };
}
```

- [ ] **Step 3: Verify**

Run (from `frontend/`): `pnpm exec tsc --noEmit`
Expected: no errors from `lib/strapi-helpers.ts` or `lib/utils.ts` (component files still error until Task 10).

- [ ] **Step 4: Commit**

```bash
git add frontend/lib/strapi-helpers.ts frontend/lib/utils.ts
git commit -m "feat(frontend): slug lookup, blur placeholders, derived view colors"
```

---

## Task 8: Revalidation route

**Files:**
- Create: `frontend/app/api/revalidate/route.ts`

- [ ] **Step 1: Create the route handler**

Create `frontend/app/api/revalidate/route.ts`:

```ts
import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { getEnv } from "@/lib/env";

export async function POST(request: NextRequest): Promise<NextResponse> {
	const secret = request.nextUrl.searchParams.get("secret");
	if (secret !== getEnv().REVALIDATE_SECRET) {
		return NextResponse.json({ message: "Invalid secret" }, { status: 401 });
	}

	revalidateTag("strapi");
	return NextResponse.json({ revalidated: true });
}
```

- [ ] **Step 2: Verify**

Run (from `frontend/`): `pnpm exec tsc --noEmit`
Expected: no errors from the route file.

- [ ] **Step 3: Commit**

```bash
git add frontend/app/api/revalidate/route.ts
git commit -m "feat(frontend): on-demand revalidation route for strapi webhook"
```

**Strapi webhook setup (manual, post-implementation):** In Strapi admin → Settings → Webhooks → Create: URL `https://<frontend-domain>/api/revalidate?secret=<REVALIDATE_SECRET>`, method POST, events = entry publish/unpublish. Document this in the final summary.

---

## Task 9: Pages — slug routing + boundary files

**Files:**
- Modify: `frontend/app/[slug]/page.tsx`
- Create: `frontend/app/[slug]/not-found.tsx`
- Create: `frontend/app/error.tsx`
- Create: `frontend/app/loading.tsx`

- [ ] **Step 1: Rewrite the collection page**

Replace the contents of `frontend/app/[slug]/page.tsx` with:

```tsx
import { notFound } from "next/navigation";
import { getCollectionView } from "@/lib/strapi-helpers";
import { CollectionGallery } from "./components/collection-gallery";

const CollectionPage = async ({
	params,
}: {
	params: Promise<{ slug: string }>;
}) => {
	const { slug } = await params;
	const view = await getCollectionView(slug);

	if (!view) notFound();

	return (
		<CollectionGallery
			photos={view.photos}
			title={slug}
			backgroundColor={view.backgroundColor}
			titleColor={view.titleColor}
		/>
	);
};

export default CollectionPage;
```

- [ ] **Step 2: Create the not-found page**

Create `frontend/app/[slug]/not-found.tsx`:

```tsx
import { Link } from "next-view-transitions";

export default function CollectionNotFound() {
	return (
		<main className="h-svh flex flex-col items-center justify-center gap-4 p-8 text-center">
			<h1 className="text-4xl">Collection not found</h1>
			<p className="text-xl">This gallery doesn&apos;t exist or was moved.</p>
			<Link href="/" className="underline">
				Back to galleries
			</Link>
		</main>
	);
}
```

- [ ] **Step 3: Create the error boundary**

Create `frontend/app/error.tsx`:

```tsx
"use client";

export default function Error({
	reset,
}: {
	error: Error & { digest?: string };
	reset: () => void;
}) {
	return (
		<main className="h-svh flex flex-col items-center justify-center gap-4 p-8 text-center">
			<h1 className="text-4xl">Something went wrong</h1>
			<button onClick={reset} className="underline">
				Try again
			</button>
		</main>
	);
}
```

- [ ] **Step 4: Create the loading state**

Create `frontend/app/loading.tsx`:

```tsx
export default function Loading() {
	return (
		<main className="h-svh flex items-center justify-center">
			<p className="text-2xl">Loading…</p>
		</main>
	);
}
```

- [ ] **Step 5: Verify**

Run (from `frontend/`): `pnpm exec tsc --noEmit`
Expected: no errors from these files (the `CollectionGallery` prop signature is added in Task 10 — if run before Task 10, expect a prop mismatch; run after Task 10 for a clean check).

- [ ] **Step 6: Commit**

```bash
git add frontend/app/[slug]/page.tsx frontend/app/[slug]/not-found.tsx frontend/app/error.tsx frontend/app/loading.tsx
git commit -m "feat(frontend): slug routing with notFound and boundary files"
```

---

## Task 10: Components — named exports, a11y, colors, blur, keys

**Files:**
- Modify: `frontend/app/components/hero-container.tsx`
- Modify: `frontend/app/components/hero-section.tsx`
- Modify: `frontend/app/components/collections-container.tsx`
- Modify: `frontend/app/components/collection-section.tsx`
- Modify: `frontend/app/components/scroll-restorer.tsx`
- Modify: `frontend/app/[slug]/components/collection-gallery.tsx`
- Modify: `frontend/app/[slug]/components/carousel-image.tsx`
- Delete: `frontend/lib/store.ts`

- [ ] **Step 1: `hero-section.tsx` — named export + return type**

Replace contents of `frontend/app/components/hero-section.tsx`:

```tsx
"use client";

import { animate, motion } from "framer-motion";
import { useEffect, useRef } from "react";

interface HeroSectionProps {
	title: string;
	subtitle: string;
}

export function HeroSection({ title, subtitle }: HeroSectionProps): React.ReactElement {
	const ref = useRef(null);

	useEffect(() => {
		animate(ref.current, { opacity: 1, x: 10, transition: { duration: 2 } });
	}, []);

	return (
		<motion.div initial={{ x: -100 }} className="h-full flex opacity-0" ref={ref}>
			<div className="my-auto p-10">
				<h1 className="text-6xl">{title}</h1>
				<p className="text-3xl">{subtitle}</p>
			</div>
		</motion.div>
	);
}
```

- [ ] **Step 2: `hero-container.tsx` — named export + import update**

Replace contents of `frontend/app/components/hero-container.tsx`:

```tsx
import { getHomeInfo } from "@/lib/strapi-helpers";
import { HeroSection } from "./hero-section";

export async function HeroContainer(): Promise<React.ReactElement> {
	const { title, subtitle } = await getHomeInfo();

	return (
		<section className="h-svh dynamic-background snap-center">
			<HeroSection title={title} subtitle={subtitle} />
		</section>
	);
}
```

- [ ] **Step 3: `scroll-restorer.tsx` — named export**

Replace contents of `frontend/app/components/scroll-restorer.tsx`:

```tsx
"use client";

import { useScrollRestorer } from "next-scroll-restorer";

export function ScrollRestorer(): null {
	useScrollRestorer();
	return null;
}
```

- [ ] **Step 4: `collection-section.tsx` — named export, drop store/console, real slug link**

Replace contents of `frontend/app/components/collection-section.tsx`:

```tsx
"use client";

import { useInView, useAnimate, useScroll, useTransform, motion } from "framer-motion";
import Image from "next/image";
import { useEffect, useRef } from "react";
import { Link } from "next-view-transitions";
import type { CollectionListItem } from "@/lib/types";

interface CollectionSectionProps {
	collection: CollectionListItem;
	collectionIndex: number;
}

export function CollectionSection({
	collection,
	collectionIndex,
}: CollectionSectionProps): React.ReactElement {
	const sectionRef = useRef(null);
	const isInView = useInView(sectionRef, { amount: "all", once: true });

	const ref = useRef(null);
	const { scrollYProgress } = useScroll({ target: ref });
	const y = useTransform(scrollYProgress, [0, 1], [-300, 350]);

	const [ImageScope, animateImage] = useAnimate();
	const [titleScope, animateTitle] = useAnimate();

	useEffect(() => {
		if (isInView) {
			animateImage(ImageScope.current, {
				y: -10,
				opacity: 1,
				transition: { duration: 1 },
			});
			animateTitle(titleScope.current, {
				opacity: 1,
				transition: { duration: 1 },
			});
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [isInView]);

	return (
		<section
			ref={sectionRef}
			className="h-svh snap-start flex p-4 relative perspective-normal"
		>
			<div className="w-1/2 relative h-full">
				<div className="relative h-full">
					<motion.h3
						style={{ y }}
						className="absolute top-[45%] left-[35%] text-4xl uppercase opacity-0"
						ref={titleScope}
						id={`${collection.slug}-id`}
					>
						<span>{collection.title}</span>
					</motion.h3>
				</div>
			</div>
			<div className="flex w-1/2">
				<div className="m-auto" ref={ref}>
					<Link href={`/${collection.slug}`} prefetch={true}>
						<motion.div ref={ImageScope} initial={{ y: 100 }} className="opacity-0">
							<Image
								priority={collectionIndex === 0}
								src={collection.coverImage.url}
								alt={collection.title}
								width={500}
								height={500}
								className="h-auto w-auto"
								placeholder={collection.coverImage.blurDataURL ? "blur" : "empty"}
								blurDataURL={collection.coverImage.blurDataURL}
							/>
						</motion.div>
					</Link>
				</div>
			</div>
		</section>
	);
}
```

- [ ] **Step 5: `collections-container.tsx` — named export, stable keys**

Replace contents of `frontend/app/components/collections-container.tsx`:

```tsx
import { Suspense } from "react";
import { getCollections } from "@/lib/strapi-helpers";
import { CollectionSection } from "./collection-section";
import { ScrollRestorer } from "./scroll-restorer";

export async function CollectionsContainer(): Promise<React.ReactElement> {
	const collections = await getCollections();

	return (
		<>
			{collections.map((collection, i) => (
				<CollectionSection
					key={collection.id}
					collection={collection}
					collectionIndex={i}
				/>
			))}
			<Suspense>
				<ScrollRestorer />
			</Suspense>
		</>
	);
}
```

- [ ] **Step 6: Update `app/page.tsx` imports**

In `frontend/app/page.tsx`, change the imports to named and keep the default page export:

```tsx
import { HeroContainer } from "./components/hero-container";
import { CollectionsContainer } from "./components/collections-container";

export default async function Home() {
	return (
		<article>
			<HeroContainer />
			<CollectionsContainer />
		</article>
	);
}
```

- [ ] **Step 7: `carousel-image.tsx` — named export + return type + blur + alt**

Replace contents of `frontend/app/[slug]/components/carousel-image.tsx`:

```tsx
import Image from "next/image";
import type { CollectionImage } from "@/lib/types";

interface CarouselImageProps {
	photo: CollectionImage;
	index: number;
	currentImage: number;
	title: string;
	handleImageClick: (index: number) => void;
}

export function CarouselImage({
	photo,
	index,
	currentImage,
	title,
	handleImageClick,
}: CarouselImageProps): React.ReactElement {
	return (
		<button
			type="button"
			className={`flex-shrink-0 h-full aspect-[4/3] cursor-pointer ${
				index === currentImage ? "ring-2 ring-primary" : ""
			}`}
			style={{ scrollSnapAlign: "start" }}
			onClick={() => handleImageClick(index)}
			aria-label={`Show ${title} photo ${index + 1}`}
		>
			<Image
				src={photo.url}
				alt={`${title} — photo ${index + 1}`}
				width={120}
				height={90}
				className="object-cover h-full w-full"
				placeholder={photo.blurDataURL ? "blur" : "empty"}
				blurDataURL={photo.blurDataURL}
			/>
		</button>
	);
}
```

- [ ] **Step 8: `collection-gallery.tsx` — named export, prop colors, a11y buttons, keyboard nav, blur, alt**

Replace contents of `frontend/app/[slug]/components/collection-gallery.tsx`:

```tsx
"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import Image from "next/image";
import { X, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { DialogDescription, DialogTitle } from "@radix-ui/react-dialog";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import { CarouselImage } from "./carousel-image";
import type { CollectionImage } from "@/lib/types";

interface CollectionGalleryProps {
	photos: CollectionImage[];
	title: string;
	backgroundColor: string;
	titleColor: string;
}

export function CollectionGallery({
	photos,
	title,
	backgroundColor,
	titleColor,
}: CollectionGalleryProps): React.ReactElement {
	const [currentImage, setCurrentImage] = useState(0);
	const [modalOpen, setModalOpen] = useState(false);
	const carouselRef = useRef<HTMLDivElement>(null);

	const scrollToImage = useCallback((index: number): void => {
		if (carouselRef.current) {
			const imageWidth = carouselRef.current.children[0].clientWidth;
			carouselRef.current.scrollTo({ left: imageWidth * index, behavior: "smooth" });
		}
	}, []);

	const handleImageClick = (index: number): void => {
		setCurrentImage(index);
		scrollToImage(index);
	};

	const handleWheel = (e: React.WheelEvent<HTMLDivElement>): void => {
		if (carouselRef.current) {
			carouselRef.current.scrollLeft += e.deltaY;
		}
	};

	const handleNavigation = useCallback(
		(direction: "prev" | "next"): void => {
			setCurrentImage((prev) =>
				direction === "prev"
					? (prev - 1 + photos.length) % photos.length
					: (prev + 1) % photos.length
			);
		},
		[photos.length]
	);

	useEffect(() => {
		scrollToImage(currentImage);
	}, [currentImage, scrollToImage]);

	useEffect(() => {
		const onKey = (e: KeyboardEvent): void => {
			if (e.key === "ArrowLeft") handleNavigation("prev");
			if (e.key === "ArrowRight") handleNavigation("next");
			if (e.key === "Escape") setModalOpen(false);
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [handleNavigation]);

	return (
		<div className="h-screen flex flex-col" id={title} style={{ backgroundColor }}>
			<div className="h-10 content-center m-4">
				<h3 className="m-auto text-center text-4xl" style={{ color: titleColor }}>
					<span>{title}</span>
				</h3>
			</div>
			<div className="flex-grow relative px-4">
				<div className="relative h-full">
					<Image
						src={photos[currentImage].url}
						alt={`${title} — photo ${currentImage + 1}`}
						fill
						className="object-contain"
						sizes="(max-width: 768px) 100vw, (max-width: 1200px) 80vw, 70vw"
						priority
						placeholder={photos[currentImage].blurDataURL ? "blur" : "empty"}
						blurDataURL={photos[currentImage].blurDataURL}
					/>
					<button
						type="button"
						className="absolute left-0 top-0 w-1/4 h-full cursor-left"
						onClick={() => handleNavigation("prev")}
						aria-label="Previous image"
					/>
					<button
						type="button"
						className="absolute top-1/2 left-1/2 w-1/5 h-1/5 cursor-expand -translate-x-1/2 -translate-y-1/2"
						onClick={() => setModalOpen(true)}
						aria-label="Open full screen view"
					/>
					<button
						type="button"
						className="absolute right-0 top-0 w-1/4 h-full cursor-right"
						onClick={() => handleNavigation("next")}
						aria-label="Next image"
					/>
				</div>
			</div>

			<div className="h-28 relative" onWheel={handleWheel}>
				<div
					ref={carouselRef}
					className="flex overflow-x-auto space-x-2 px-4 py-2 h-full scrollbar-hide"
					style={{ scrollSnapType: "x mandatory" }}
				>
					{photos.map((photo, index) => (
						<CarouselImage
							key={photo.id}
							photo={photo}
							index={index}
							currentImage={currentImage}
							title={title}
							handleImageClick={handleImageClick}
						/>
					))}
				</div>
			</div>

			<Dialog open={modalOpen} onOpenChange={setModalOpen}>
				<DialogContent className="max-w-[95vw] max-h-[95vh] w-full h-full p-0">
					<VisuallyHidden>
						<DialogTitle></DialogTitle>
					</VisuallyHidden>
					<VisuallyHidden>
						<DialogDescription />
					</VisuallyHidden>
					<div className="relative w-full h-full">
						<Image
							src={photos[currentImage].url}
							alt={`${title} — photo ${currentImage + 1}`}
							fill
							className="object-contain"
							sizes="95vw"
						/>
						<Button
							variant="outline"
							size="icon"
							className="absolute top-4 right-4 z-10"
							onClick={() => setModalOpen(false)}
							aria-label="Close full screen view"
						>
							<X className="h-4 w-4" />
						</Button>
						<Button
							variant="outline"
							size="icon"
							className="absolute left-4 top-1/2 transform -translate-y-1/2 z-10"
							onClick={() => handleNavigation("prev")}
							aria-label="Previous image"
						>
							<ChevronLeft className="h-4 w-4" />
						</Button>
						<Button
							variant="outline"
							size="icon"
							className="absolute right-4 top-1/2 transform -translate-y-1/2 z-10"
							onClick={() => handleNavigation("next")}
							aria-label="Next image"
						>
							<ChevronRight className="h-4 w-4" />
						</Button>
					</div>
				</DialogContent>
			</Dialog>
		</div>
	);
}
```

- [ ] **Step 9: Delete the Zustand store**

```bash
git rm frontend/lib/store.ts
```

- [ ] **Step 10: Verify**

Run (from `frontend/`): `pnpm exec tsc --noEmit && pnpm lint`
Expected: no type errors, no lint errors. (No remaining references to `useStore` or `orderCollection`.)

- [ ] **Step 11: Commit**

```bash
git add -A frontend/app frontend/lib
git commit -m "refactor(frontend): named exports, a11y controls, derived colors, blur placeholders"
```

---

## Task 11: Full verification + summary

**Files:** none (verification only)

- [ ] **Step 1: Build the frontend**

Run (from `frontend/`): `pnpm build`
Expected: build succeeds with no type or lint errors.

- [ ] **Step 2: Dev-server smoke test**

Start backend (`cd backend && pnpm develop`) and frontend (`cd frontend && pnpm dev`). In a browser verify:
- Home page renders, hero animates, hue shifts on scroll.
- Clicking a collection navigates to `/<slug>` with a view transition; colors match the section.
- Directly loading `/<slug>` (new tab, no prior navigation) renders correct colors (not blank) — confirms the deterministic derivation.
- Loading an unknown slug (e.g. `/does-not-exist`) shows the not-found page.
- Keyboard ←/→ navigate images; Esc closes the lightbox; Tab reaches the nav buttons.

- [ ] **Step 3: Confirm no stray references**

Run (from repo root): `grep -rn "force-cache\|useStore\|orderCollection\|export default" frontend/app frontend/lib`
Expected: `export default` only in Next special files (`page.tsx`, `layout.tsx`, `error.tsx`, `not-found.tsx`, `loading.tsx`); no `force-cache`, `useStore`, or `orderCollection`.

- [ ] **Step 4: Final commit (if anything outstanding)**

```bash
git add -A && git commit -m "chore(frontend): finalize codebase hardening" || echo "nothing to commit"
```

---

## Self-Review Notes

- **Spec coverage:** slug field + backfill (T1), deps/tailwind/dialog (T2), env singleton (T3), zod schemas/types (T4), query caching+error body (T5), color derivation (T6), slug lookup + blur + null guard (T7), revalidation route (T8), notFound + boundary files (T9), named exports + a11y + colors + blur + keys + store deletion (T10), verification (T11). All spec sections mapped.
- **Type consistency:** `getCollectionColors`/`getCollectionHueDeg` (T6) used by `getCollectionView` (T7); `CollectionView`, `CollectionListItem`, `CollectionImage`, `Home` (T4) used consistently in T7/T9/T10; `CollectionGallery` prop signature (T10) matches usage in `page.tsx` (T9).
- **Framework exception:** named-exports rule applies to regular components; Next special files keep default exports.
