import { revalidateTag } from 'next/cache'
import type { CollectionAfterChangeHook, CollectionAfterDeleteHook, PayloadRequest } from 'payload'

import { CONTENT_TAG } from '@/lib/contentCache'

/**
 * Expires the static pages, so the next visit shows the change. Next.js applies this when the
 * request is done, which is after Payload has committed its transaction.
 */
const revalidateContent = (req: PayloadRequest) => {
  try {
    revalidateTag(CONTENT_TAG, { expire: 0 })
  } catch (error) {
    // Scripts and database tests run outside of Next.js, where there is no cache to refresh.
    if (error instanceof Error && error.message.includes('static generation store missing')) return
    req.payload.logger.error({ err: error, msg: 'Refreshing the static pages failed' })
  }
}

export const revalidateAfterChange: CollectionAfterChangeHook = ({ req }) => {
  revalidateContent(req)
}

export const revalidateAfterDelete: CollectionAfterDeleteHook = ({ req }) => {
  revalidateContent(req)
}
