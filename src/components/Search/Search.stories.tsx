import { ComponentProps } from 'react'
import { InstantSearch } from 'react-instantsearch'

import { Search } from './Search'
import { SearchBar } from './SearchBar'
import { SearchHits } from './SearchHits'

export default {
  title: 'Search',
  component: Search,
  parameters: {
    // TODO: remove once the green text links have enough contrast (2.6 to 2.75, needs 4.5).
    a11y: { test: 'todo' },
  },
}

type SearchClient = NonNullable<ComponentProps<typeof InstantSearch>['searchClient']>

const hit = (id: string, name: string, matched: string) => {
  const highlight = { value: name, matchLevel: 'partial', matchedWords: [matched] }
  return {
    objectID: id,
    name_en: name,
    name_de: name,
    _highlightResult: { name_en: highlight, name_de: highlight },
  }
}

const hitsByIndex: Record<string, ReturnType<typeof hit>[]> = {
  person: [hit('1', 'Isaac', 'isa'), hit('2', 'Isaiah', 'isa')],
  time: [hit('3', 'Time of Isaiah', 'isa')],
  event: [],
}

/** Answers with fixed hits, so the story never asks Algolia. */
const searchClient = {
  search: (requests: { indexName: string }[]) =>
    Promise.resolve({
      results: requests.map(({ indexName }) => {
        const hits = hitsByIndex[indexName] ?? []
        return {
          index: indexName,
          hits,
          nbHits: hits.length,
          page: 0,
          nbPages: 1,
          hitsPerPage: 20,
          processingTimeMS: 1,
          query: '',
          params: '',
          exhaustiveNbHits: true,
        }
      }),
    }),
} as SearchClient

export const Default = () => (
  <div
    style={{
      display: 'flex',
      flexDirection: 'column',
      gap: '1rem',
    }}
  >
    <Search />
    <InstantSearch indexName="person" searchClient={searchClient}>
      <SearchBar />
      <SearchHits />
    </InstantSearch>
  </div>
)
