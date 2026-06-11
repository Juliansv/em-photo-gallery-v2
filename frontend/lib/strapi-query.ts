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
		throw new Error(
			`Strapi request failed (${res.status}) for "${url}": ${body}`
		);
	}

	return res.json();
}
