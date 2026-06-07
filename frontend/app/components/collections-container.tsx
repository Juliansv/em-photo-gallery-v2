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
