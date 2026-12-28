import { describe, expect, it } from 'vitest'

import { requireTestDatabase } from './testDatabase'

describe('requireTestDatabase', () => {
  it('accepts a local database with another name', () => {
    const url = 'postgres://user:pass@127.0.0.1:5434/timeline_validation'
    expect(requireTestDatabase(url)).toBe(url)
  })

  it.each([
    ['no url', undefined],
    ['the everyday database', 'postgres://user:pass@localhost:5434/timeline'],
    ['no database name', 'postgres://user:pass@localhost:5434'],
    ['another host', 'postgres://user:pass@db.example.com/timeline_validation'],
    ['a host hidden in a parameter', 'postgres://user:pass@localhost/other?host=db.example.com'],
  ])('refuses %s', (_, url) => {
    expect(() => requireTestDatabase(url)).toThrow('TEST_POSTGRES_URL')
  })
})
