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
