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
