import { resolveRelations } from './boundaries'
import type { EntryKey, SequenceEntry } from './types'

const isDated = ({ start, end, ongoing }: SequenceEntry): boolean =>
  start !== undefined || (end !== undefined && !ongoing)

/** Entries with a year, plus those connected to one directly or through a chain of relations. */
export const findConnectedKeys = (entries: SequenceEntry[]): Set<EntryKey> => {
  const neighbours = new Map<EntryKey, EntryKey[]>(entries.map(({ key }) => [key, []]))
  resolveRelations(entries).forEach(({ statement }) => {
    neighbours.get(statement.entry)?.push(statement.target)
    neighbours.get(statement.target)?.push(statement.entry)
  })

  // A set can grow while it is iterated, so this follows every chain to its end.
  const connected = new Set(entries.filter(isDated).map(({ key }) => key))
  connected.forEach((key) => neighbours.get(key)?.forEach((next) => connected.add(next)))
  return connected
}
