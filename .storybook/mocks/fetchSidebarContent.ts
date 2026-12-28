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

/** Replaces the sidebar request in stories that run without a server. */
export const fetchSidebarContent = () => Promise.resolve(isaac)
