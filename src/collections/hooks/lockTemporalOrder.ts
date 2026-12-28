import { type PostgresAdapter, sql } from '@payloadcms/db-postgres'
import type { PayloadRequest } from 'payload'

/** Any fixed number works, as long as nothing else in this database locks with the same one. */
const LOCK_ID = 20261227

/**
 * Lets only one save or deletion at a time look at the order of all entries. The next one waits
 * until this transaction ends and then sees its result. Without a transaction there is nothing to
 * bind the lock to, so the caller continues without it.
 */
export const lockTemporalOrder = async ({ payload, transactionID }: PayloadRequest) => {
  const id = await transactionID
  // The general adapter type does not know what a session of this database can do.
  const { sessions } = payload.db as unknown as PostgresAdapter
  const session = id ? sessions[id] : undefined
  await session?.db.execute(sql`SELECT pg_advisory_xact_lock(${LOCK_ID})`)
}
