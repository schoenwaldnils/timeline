import type { Person } from '@/@types/Person.d'

const isaac: Person = {
  id: '1',
  name: 'Isaac',
  gender: 'male',
  startYear: -1917,
  endYear: -1737,
  age: 180,
  parents: [{ id: '2', name: 'Abraham', gender: 'male' }],
}

/** Replaces the server action, which would load Payload into the browser. */
export const fetchContentData = () => Promise.resolve(isaac)
