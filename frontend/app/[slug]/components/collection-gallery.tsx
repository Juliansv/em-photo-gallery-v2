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
