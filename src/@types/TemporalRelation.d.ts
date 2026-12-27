import type { AlgoliaIndex } from './algolia.d'

/** Reads from the entry that lists it: "this entry is <relation> <name>". */
export type TemporalRelation = {
  relation: 'before' | 'while' | 'after'
  type: AlgoliaIndex
  id: string
  name: string
}
