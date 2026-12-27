import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'

import { loadSequenceEntries } from '@/lib/sequenceEntries'
import { createSequenceReport } from '@/lib/sequenceReport'

import { createEntryTools, type EntryRef, type EntryTools, relation } from './entries'

let tools: EntryTools

beforeAll(async () => {
  tools = await createEntryTools()
})

afterEach(() => tools.cleanUp())

afterAll(() => tools.payload.destroy())

/** The database also holds other entries, so only the ones created here are compared. */
const loadReport = async (refs: EntryRef[]) => {
  const report = createSequenceReport(
    await loadSequenceEntries({ payload: tools.payload, locale: 'de' }),
  )
  const isOwn = ({ name }: { name: string }) => refs.some((ref) => ref.name === name)
  const namesOf = (entries: { name: string }[]) =>
    entries
      .filter(isOwn)
      .map(({ name }) => name)
      .sort()

  return {
    contradictions: report.contradictions
      .filter(({ entries }) => entries.some(isOwn))
      .map(({ entries, text }) => ({ names: namesOf(entries), text })),
    missingTargets: namesOf(report.missingTargets),
    hidden: namesOf(report.hidden),
  }
}

describe('sequence report', () => {
  it('loads every entry, not only a first page', async () => {
    const counts = await Promise.all(
      (['person', 'time', 'event'] as const).map((collection) =>
        tools.payload.count({ collection }),
      ),
    )
    const total = counts.reduce((sum, { totalDocs }) => sum + totalDocs, 0)

    expect(await loadSequenceEntries({ payload: tools.payload })).toHaveLength(total)
  })

  it('has nothing to report if all relations lead to a dated entry', async () => {
    const dated = await tools.create('event', 'Dated', { year: 100 })
    const middle = await tools.create('time', 'Middle', {
      temporalRelations: [relation('after', dated)],
    })
    const last = await tools.create('person', 'Last', {
      temporalRelations: [relation('after', middle)],
    })
    const alone = await tools.create('person', 'Alone')

    expect(await loadReport([dated, middle, last, alone])).toEqual({
      contradictions: [],
      missingTargets: [],
      hidden: [],
    })
  })

  it('lists a contradiction once with all entries involved', async () => {
    const person = await tools.create('person', 'Person', { startYear: 100 })
    const time = await tools.create('time', 'Time')
    const event = await tools.create('event', 'Event')
    await tools.forceRelations(person, [relation('after', time)])
    await tools.forceRelations(time, [relation('after', event)])
    await tools.forceRelations(event, [relation('after', person)])

    const { contradictions } = await loadReport([person, time, event])

    expect(contradictions).toHaveLength(1)
    expect(contradictions[0].names).toEqual([event.name, person.name, time.name])
    expect(contradictions[0].text).toContain(`"${person.name}" is after "${time.name}"`)
    // The circle is impossible in any year, so the year is not the reason.
    expect(contradictions[0].text).not.toContain('starts in')
  })

  it('lists relations that lost their target', async () => {
    const target = await tools.create('time', 'Target')
    const event = await tools.create('event', 'Event', {
      year: 100,
      temporalRelations: [relation('after', target)],
    })
    await tools.forceRemove(target)

    expect(await loadReport([event])).toEqual({
      contradictions: [],
      missingTargets: [event.name],
      hidden: [],
    })
  })

  it('lists connected entries without a path to a dated one', async () => {
    const target = await tools.create('time', 'Target')
    const event = await tools.create('event', 'Event', {
      temporalRelations: [relation('after', target)],
    })

    expect((await loadReport([target, event])).hidden).toEqual([event.name, target.name])
  })
})
