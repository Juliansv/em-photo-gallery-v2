import { z } from "zod";

const EnvSchema = z.object({
	STRAPI_HOST: z.string().url(),
	STRAPI_TOKEN: z.string().min(1),
	REVALIDATE_SECRET: z.string().min(1),
});

type Env = z.infer<typeof EnvSchema>;

const _env: Env = EnvSchema.parse({
	STRAPI_HOST: process.env.STRAPI_HOST,
	STRAPI_TOKEN: process.env.STRAPI_TOKEN,
	REVALIDATE_SECRET: process.env.REVALIDATE_SECRET,
});

export function getEnv(): Env {
	return _env;
}
