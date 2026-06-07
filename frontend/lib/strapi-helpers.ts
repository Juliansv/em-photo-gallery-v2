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
