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
