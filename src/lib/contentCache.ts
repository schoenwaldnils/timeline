import { unstable_cache } from 'next/cache'

/** Marks everything that is built from persons, times and events. */
export const CONTENT_TAG = 'content'

/**
 * Tags data used by prerendered pages and route handlers for on-demand refresh.
 * The cache key includes the build so each deployment reads the current content.
 */
export const cacheContent = <Args extends unknown[], Result>(
  name: string,
  load: (...args: Args) => Promise<Result>,
  tags = [CONTENT_TAG],
) => unstable_cache(load, [name, process.env.CONTENT_CACHE_BUILD ?? ''], { tags })
