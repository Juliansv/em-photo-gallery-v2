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
