import type { CSSProperties } from 'react'

import type { SequenceEntry, YearRange } from '@/utils/sequence'

/** Sizes in px. The measurement uses them directly, the stylesheet through `labelStyle`. */
const FONT_SIZE = 12
const PADDING = 8
const GAP = 8
const FADE = 24

type LabelStyle = CSSProperties & Record<`--Entry-${string}`, string>

/** Set on an ancestor of the entries, so they are rendered with the sizes they were measured with. */
export const labelStyle: LabelStyle = {
  '--Entry-fontSize': `${FONT_SIZE}px`,
  '--Entry-padding': `${PADDING}px`,
  '--Entry-gap': `${GAP}px`,
  '--Entry-fade': `${FADE}px`,
}

export type EntryLabel = {
  /** Empty if there is nothing to show on that side. */
  start: string
  name: string
  end: string
  fadesStart: boolean
  fadesEnd: boolean
}

const isApproximate = ({ min, max }: YearRange) => min !== max
/** Unknown or approximate. */
const isUncertain = (range: YearRange | undefined) => !range || isApproximate(range)
const middleOf = ({ min, max }: YearRange) => Math.round((min + max) / 2)

/** The fade marks an approximate year, so the text does not have to. */
const yearLabel = (range: YearRange | undefined) => (range ? `${middleOf(range)}` : '')

const endLabel = ({ type, end, ongoing }: SequenceEntry) => {
  if (ongoing) return '→'
  return type === 'event' ? '' : yearLabel(end)
}

export const getEntryLabel = (entry: SequenceEntry): EntryLabel => ({
  start: yearLabel(entry.start),
  name: entry.name,
  end: endLabel(entry),
  fadesStart: isUncertain(entry.start),
  fadesEnd: !entry.ongoing && isUncertain(entry.end),
})

type Translate = (key: string) => string

const spokenYear = (range: YearRange, t: Translate) => {
  const year = middleOf(range)
  const text =
    year <= 0
      ? `${Math.abs(year)} ${t('time.extension-negative')}`
      : `${year} ${t('time.extension-positive')}`

  return isApproximate(range) ? `${t('approx')} ${text}` : text
}

/** The label in words, because symbols such as "-" and "→" are not read out reliably, nor is the fade. */
export const getAccessibleName = (
  { type, name, start, end, ongoing }: SequenceEntry,
  t: Translate,
): string => {
  if (type === 'event') return `${name}, ${start ? spokenYear(start, t) : t('unknown')}`

  const startText = start
    ? `${t('time.start')} ${spokenYear(start, t)}`
    : t('temporal-relations.unknown-start')
  const knownEnd = end
    ? `${t('time.end')} ${spokenYear(end, t)}`
    : t('temporal-relations.unknown-end')

  return [name, startText, ongoing ? t('time.ongoing') : knownEnd].join(', ')
}

/** Returns a function that gives the width in px an entry needs to show its whole label. */
export const createMeasure = () => {
  const context = document.createElement('canvas').getContext('2d')
  const { fontFamily, fontWeight } = getComputedStyle(document.body)
  if (context) context.font = `${fontWeight} ${FONT_SIZE}px ${fontFamily}`

  return (entry: SequenceEntry): number => {
    const { start, name, end, fadesStart, fadesEnd } = getEntryLabel(entry)
    const parts = [start, name, end].filter(Boolean)
    const text = parts.reduce(
      (sum, part) => sum + Math.ceil(context?.measureText(part).width ?? 0),
      0,
    )

    return (
      text +
      (parts.length - 1) * GAP +
      2 * PADDING +
      (fadesStart ? FADE : 0) +
      (fadesEnd ? FADE : 0)
    )
  }
}
