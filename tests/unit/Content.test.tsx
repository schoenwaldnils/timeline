import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { TemporalRelation } from '@/@types/TemporalRelation.d'
import { ContentEvent, ContentPerson, ContentTime } from '@/components/Content'
import { useSidebarStore } from '@/hooks/useSidebarStore'
import en from '@/messages/en.json'
import type { Event as PayloadEvent } from '@/payload-types'
import { formatEvent } from '@/utils/objectFormating/formatData'
import { toInverseRelations } from '@/utils/objectFormating/temporalRelations'

const renderContent = (ui: ReactNode) =>
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      {ui}
    </NextIntlClientProvider>,
  )

/** The value cell next to a table title, or null if there is no such row. */
const row = (title: string) => screen.queryByText(`${title}:`)?.nextElementSibling ?? null

const names = (title: string) =>
  Array.from(row(title)?.querySelectorAll('button') ?? [], (button) => button.textContent)

beforeEach(() => {
  // The admin link asks for the current user.
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(new Response(null, { status: 401 }))),
  )
  useSidebarStore.setState({ active: false, type: undefined, id: undefined })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('unknown and ongoing years', () => {
  it('shows an event without a year as unknown', () => {
    renderContent(<ContentEvent id="1" name="Event" />)
    expect(row('year')?.textContent).toBe('unknown')
  })

  it('shows year 0 of an event', () => {
    renderContent(<ContentEvent id="1" name="Event" year={0} />)
    expect(row('year')?.textContent).toBe('0 B.C.E.')
  })

  it('shows unknown start and end of a time', () => {
    renderContent(<ContentTime id="1" name="Time" />)
    expect(row('start')?.textContent).toBe('unknown')
    expect(row('end')?.textContent).toBe('unknown')
  })

  it('shows an ongoing time', () => {
    renderContent(<ContentTime id="1" name="Time" startYear={33} ongoing />)
    expect(row('end')?.textContent).toBe('ongoing')
  })

  it('has no died row for an ongoing person', () => {
    renderContent(<ContentPerson id="1" name="Person" gender="male" startYear={0} ongoing />)
    expect(row('born')?.textContent).toBe('0 B.C.E.')
    expect(row('died')).toBeNull()
  })
})

describe('temporal relations', () => {
  const relations: TemporalRelation[] = [
    { relation: 'after', type: 'event', id: '1', name: 'Zeta' },
    { relation: 'after', type: 'time', id: '1', name: 'Alpha' },
    { relation: 'after', type: 'time', id: '1', name: 'Alpha' },
    { relation: 'before', type: 'person', id: '2', name: 'Beta' },
  ]

  it.each([
    [
      'person',
      <ContentPerson key="p" id="9" name="P" gender="male" temporalRelations={relations} />,
    ],
    ['time', <ContentTime key="t" id="9" name="T" temporalRelations={relations} />],
    ['event', <ContentEvent key="e" id="9" name="E" temporalRelations={relations} />],
  ])('lists them for a %s, sorted and without duplicates', (_, ui) => {
    renderContent(ui)

    expect(names('after')).toEqual(['Alpha', 'Zeta'])
    expect(names('before')).toEqual(['Beta'])
    expect(row('while')).toBeNull()
  })

  it('opens the related entry in the sidebar', () => {
    renderContent(<ContentEvent id="9" name="E" temporalRelations={relations} />)
    fireEvent.click(screen.getByRole('button', { name: 'Alpha' }))

    expect(useSidebarStore.getState()).toMatchObject({ active: true, type: 'time', id: '1' })
  })

  it('shows own and reversed relations of an entry together', () => {
    const inverse = toInverseRelations(
      {
        person: [
          {
            id: 2,
            name: 'Later person',
            temporalRelations: [
              // Another target with the same id in another collection.
              { relation: 'before', target: { relationTo: 'time', value: 9 } },
              { relation: 'after', target: { relationTo: 'event', value: 9 } },
            ],
          },
        ],
        time: [
          {
            id: 3,
            name: 'Same time',
            temporalRelations: [
              { relation: 'while', target: { relationTo: 'event', value: 9 } },
              { relation: 'while', target: { relationTo: 'event', value: 8 } },
            ],
          },
        ],
        event: [],
      },
      'event',
      9,
    )
    const earlier: PayloadEvent = { id: 4, name: 'Earlier', createdAt: '', updatedAt: '' }
    const event = formatEvent(
      {
        id: 9,
        name: 'E',
        temporalRelations: [
          {
            relation: 'after',
            target: { relationTo: 'event', value: earlier },
          },
          // The target no longer exists.
          { relation: 'after', target: { relationTo: 'event', value: 5 } },
        ],
      },
      inverse,
    )
    renderContent(<ContentEvent {...event} />)

    expect(names('before')).toEqual(['Later person'])
    expect(names('while')).toEqual(['Same time'])
    expect(names('after')).toEqual(['Earlier'])
  })
})
