import {
  type EntryKey,
  findConnectedKeys,
  findContradictions,
  type SequenceEntry,
} from '@/utils/sequence'

import { describeContradiction } from './sequenceContradictionText'

export type SequenceReport = {
  contradictions: { text: string; entries: SequenceEntry[] }[]
  /** Entries with at least one relation whose target no longer exists. */
  missingTargets: SequenceEntry[]
  /** Entries that take part in a relation, but have no path to a dated entry. */
  hidden: SequenceEntry[]
}

/** What an editor has to fix, so that every relation has an effect in the Sequence. */
export const createSequenceReport = (entries: SequenceEntry[]): SequenceReport => {
  const byKey = new Map(entries.map((entry) => [entry.key, entry]))
  const targets = new Set<EntryKey>(
    entries.flatMap(({ relations }) => relations.flatMap(({ target }) => target ?? [])),
  )
  const connected = findConnectedKeys(entries)

  return {
    contradictions: findContradictions(entries).map((contradiction) => ({
      text: describeContradiction(contradiction, entries),
      entries: contradiction.entries.flatMap((key) => byKey.get(key) ?? []),
    })),
    missingTargets: entries.filter(({ relations }) =>
      relations.some(({ target }) => target === null || !byKey.has(target)),
    ),
    hidden: entries.filter(
      ({ key, relations }) => !connected.has(key) && (relations.length > 0 || targets.has(key)),
    ),
  }
}
