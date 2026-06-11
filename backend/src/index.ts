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
    // Backfill against the *published* version, since that is what the public
    // REST API serves. For each live entry missing a slug, set it on the draft
    // and republish so the change reaches the API.
    const collections = await strapi.documents('api::collection.collection').findMany({
      fields: ['title', 'slug'],
      status: 'published',
    });

    for (const collection of collections) {
      if (collection.slug) continue;
      const slug = slugify(collection.title ?? '');
      if (!slug) continue;
      await strapi.documents('api::collection.collection').update({
        documentId: collection.documentId,
        data: { slug },
      });
      await strapi.documents('api::collection.collection').publish({
        documentId: collection.documentId,
      });
      strapi.log.info(`Backfilled slug "${slug}" for collection "${collection.title}"`);
    }
  },
};
