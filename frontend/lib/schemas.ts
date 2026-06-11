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
