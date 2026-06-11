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
