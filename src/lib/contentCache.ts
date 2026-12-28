import { unstable_cache } from 'next/cache'

/** Marks everything that is built from persons, times and events. */
export const CONTENT_TAG = 'content'

/**
 * Caches what a static page reads from the database and tags it, so that `revalidateContent` can
 * refresh the page. The cache outlives a deployment, so the key contains the build: a new build
 * always reads the current content.
 */
export const cacheContent = <Args extends unknown[], Result>(
  name: string,
  load: (...args: Args) => Promise<Result>,
) => unstable_cache(load, [name, process.env.CONTENT_CACHE_BUILD ?? ''], { tags: [CONTENT_TAG] })
