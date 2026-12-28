import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { getAccessibleName, getEntryLabel } from '@/components/Sequence/entryLabel'
import { SequenceView } from '@/components/Sequence/SequenceView'
import { useSidebarStore } from '@/hooks/useSidebarStore'
import { useStore } from '@/hooks/useStore'
import messages from '@/messages/en.json'
import type { EntryType, SequenceEntry, SequenceRelation } from '@/utils/sequence'

// jsdom has no `matchMedia`, which the store asks for the theme as soon as it is loaded.
vi.hoisted(() => {
  window.matchMedia = () => new EventTarget() as MediaQueryList
})

const createEntry = (
  type: EntryType,
  id: string,
  { start, end, ...props }: Partial<SequenceEntry> = {},
): SequenceEntry => ({
  key: `${type}:${id}`,
  id,
  type,
  name: `${type} ${id}`,
  start,
  end: type === 'event' ? start : end,
  ongoing: false,
  relations: [],
  ...props,
})

const year = (min: number, max = min) => ({ min, max })
const after = (target: SequenceRelation['target']): SequenceRelation => ({
  relation: 'after',
  target,
})

const entries = [
  createEntry('time', '1', { start: year(-1000), end: year(-900) }),
  createEntry('time', '2', { start: year(33), ongoing: true }),
  createEntry('person', '1', { start: year(-980), end: year(-920) }),
  createEntry('event', '1', { start: year(-950) }),
  createEntry('event', '2', { start: year(-800) }),
  createEntry('event', '3', { relations: [after('event:1')] }),
]

const renderView = () =>
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <SequenceView entries={entries} />
    </NextIntlClientProvider>,
  )

/** The label for screen readers comes first in the button. */
const getName = (button: HTMLElement) => button.firstElementChild?.textContent ?? ''
const getEntry = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name},`) })
const getHorizontal = () =>
  new Map(
    screen
      .getAllByRole('button')
      .map((button) => [getName(button), { left: button.style.left, width: button.style.width }]),
  )
const getStates = (state: string) =>
  screen
    .getAllByRole('button')
    .filter((button) => button.className.includes(`Entry__${state}`))
    .map((button) => getName(button).split(',')[0])

const showAll = { showPersons: true, showTimes: true, showEvents: true }
const resetStores = () => {
  useStore.setState({ filter: showAll })
  useSidebarStore.setState({ active: false, type: undefined, id: undefined })
}

beforeEach(() => {
  resetStores()
  // jsdom has no canvas. Six pixels per character are close enough for the order.
  const context = { font: '', measureText: (text: string) => ({ width: text.length * 6 }) }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    context as unknown as RenderingContext,
  )
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('entry label', () => {
  const t = (key: string) => key

  it('shows the years around the name, with a minus before the common era', () => {
    const entry = createEntry('person', '1', { start: year(-1000), end: year(40) })
    expect(getEntryLabel(entry)).toMatchObject({ start: '-1000', name: 'person 1', end: '40' })
  })

  it('shows an event with one year', () => {
    expect(getEntryLabel(createEntry('event', '1', { start: year(33) }))).toMatchObject({
      start: '33',
      end: '',
      fadesStart: false,
      fadesEnd: false,
    })
  })

  it('fades out and shows the rounded middle of an approximate year', () => {
    const entry = createEntry('person', '1', { start: year(-800, -760), end: year(-705, -700) })
    expect(getEntryLabel(entry)).toMatchObject({
      start: '-780',
      end: '-702',
      fadesStart: true,
      fadesEnd: true,
    })
  })

  it('shows an arrow for an ongoing entry', () => {
    const entry = createEntry('time', '1', { start: year(33), ongoing: true })
    expect(getEntryLabel(entry)).toMatchObject({ end: '→', fadesEnd: false })
  })

  it('fades out on an unknown side and shows no text there', () => {
    expect(getEntryLabel(createEntry('time', '1', { end: year(-900) }))).toMatchObject({
      start: '',
      end: '-900',
      fadesStart: true,
      fadesEnd: false,
    })
    expect(getEntryLabel(createEntry('event', '1'))).toMatchObject({
      start: '',
      end: '',
      fadesStart: true,
      fadesEnd: true,
    })
  })

  it('uses words instead of symbols in the accessible name', () => {
    expect(
      getAccessibleName(createEntry('person', '1', { start: year(-800, -760), end: year(40) }), t),
    ).toBe(
      'person 1, time.start approx 780 time.extension-negative, time.end 40 time.extension-positive',
    )
    expect(getAccessibleName(createEntry('time', '1', { ongoing: true }), t)).toBe(
      'time 1, temporal-relations.unknown-start, time.ongoing',
    )
    expect(getAccessibleName(createEntry('person', '1', { start: year(1) }), t)).toBe(
      'person 1, time.start 1 time.extension-positive, temporal-relations.unknown-end',
    )
    expect(getAccessibleName(createEntry('event', '1'), t)).toBe('event 1, unknown')
  })
})

describe('SequenceView', () => {
  it('puts times in the first band, events and persons in the second', () => {
    renderView()
    const [times, others] = screen.getAllByRole('group')

    expect(times).toBe(screen.getByRole('group', { name: 'times' }))
    expect(within(times).getAllByRole('button')).toHaveLength(2)
    expect(others).toBe(screen.getByRole('group', { name: 'events, persons' }))
    expect(within(others).getAllByRole('button')).toHaveLength(4)
  })

  it('orders the buttons from left to right', () => {
    renderView()
    screen.getAllByRole('group').forEach((band) => {
      const lefts = within(band)
        .getAllByRole('button')
        .map((button) => parseFloat(button.style.left))
      expect(lefts).toEqual([...lefts].sort((a, b) => a - b))
    })
  })

  it('moves nothing sideways when the filter changes', () => {
    renderView()
    const before = getHorizontal()

    act(() => useStore.getState().setFilter({ showPersons: false }))
    const filtered = getHorizontal()

    expect(filtered.size).toBe(before.size - 1)
    filtered.forEach((position, name) => expect(position).toEqual(before.get(name)))
  })

  it('removes a band that the filter leaves empty', () => {
    renderView()
    act(() => useStore.getState().setFilter({ showTimes: false }))
    expect(screen.getAllByRole('group')).toHaveLength(1)

    act(() => useStore.getState().setFilter({ showEvents: false, showPersons: false }))
    expect(screen.queryAllByRole('group')).toHaveLength(0)
  })

  it('renders without entries', () => {
    render(
      <NextIntlClientProvider locale="en" messages={messages}>
        <SequenceView entries={[]} />
      </NextIntlClientProvider>,
    )
    expect(screen.queryAllByRole('button')).toHaveLength(0)
  })

  it('opens the sidebar and marks related entries, whichever side holds the relation', () => {
    renderView()

    fireEvent.click(getEntry('event 3'))
    expect(useSidebarStore.getState()).toMatchObject({ active: true, type: 'event', id: '3' })
    expect(getEntry('event 3').getAttribute('aria-current')).toBe('true')
    expect(getStates('related')).toEqual(['event 1'])
    expect(getStates('dimmed')).toHaveLength(4)

    fireEvent.click(getEntry('event 1'))
    expect(getStates('selected')).toEqual(['event 1'])
    expect(getStates('related')).toEqual(['event 3'])
  })

  it('dims nothing if the selected entry has no relations', () => {
    renderView()
    fireEvent.click(getEntry('person 1'))
    expect(getStates('selected')).toEqual(['person 1'])
    expect(getStates('dimmed')).toEqual([])
  })

  it('follows the sidebar', () => {
    vi.useFakeTimers()
    renderView()

    act(() => useSidebarStore.getState().setSidebar({ type: 'event', id: '1' }))
    expect(getStates('selected')).toEqual(['event 1'])

    act(() => useSidebarStore.getState().hideSidebar())
    expect(getStates('selected')).toEqual([])
    expect(getStates('dimmed')).toEqual([])

    act(() => {
      vi.runAllTimers()
    })
    vi.useRealTimers()
  })

  it('has no accessibility violations', async () => {
    const { container } = renderView()
    fireEvent.click(getEntry('event 3'))
    const { violations } = await axe(container)
    expect(violations).toEqual([])
  })
})
