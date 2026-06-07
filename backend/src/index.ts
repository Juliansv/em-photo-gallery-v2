import type { Core } from '@strapi/strapi';

// Combining diacritical marks (U+0300–U+036F) left over after NFKD normalization.
const COMBINING_MARKS = new RegExp('[\\u0300-\\u036f]', 'g');

function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(COMBINING_MARKS, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export default {
  /**
   * An asynchronous register function that runs before
   * your application is initialized.
   */
  register(/* { strapi }: { strapi: Core.Strapi } */) {},

  /**
   * An asynchronous bootstrap function that runs before
   * your application gets started.
   *
   * Backfills slugs for any existing collections that don't have one yet,
   * so legacy entries get clean URLs without manual re-saving. Idempotent.
   */
  async bootstrap({ strapi }: { strapi: Core.Strapi }) {
    const collections = await strapi.documents('api::collection.collection').findMany({
      fields: ['title', 'slug'],
      status: 'draft',
    });

    for (const collection of collections) {
      if (collection.slug) continue;
      const slug = slugify(collection.title ?? '');
      if (!slug) continue;
      await strapi.documents('api::collection.collection').update({
        documentId: collection.documentId,
        data: { slug },
      });
      strapi.log.info(`Backfilled slug "${slug}" for collection "${collection.title}"`);
    }
  },
};
