import arraySort from 'array-sort'

import { TimelineEvent } from '@/@types/TimelineEvent'
import { Timespan, TimespanSource } from '@/@types/Timespan'
import { Store } from '@/hooks/useStore'
import type {
  Event as PayloadEvent,
  Person as PayloadPerson,
  Time as PayloadTime,
} from '@/payload-types'

import { scaleNumber, scaleNumbers } from '../scaleNumbers'
import { formatEvent } from './formatData'
import { positionTimes } from './positionTimes'
import { updateEventProps } from './updateEventProps'
import { updateTimeProps } from './updateTimeProps'

type ScaledTimespan = Omit<Timespan, 'rowIndex'>

const showInTimeline = (
  timespan: TimespanSource & Partial<ScaledTimespan>,
): timespan is ScaledTimespan => timespan.pixelStart != null && timespan.pixelEnd != null

// The timeline query selects only the fields below, so the documents are
// narrowed accordingly (Payload's `select` narrows the returned type too).
export type TimelinePerson = Pick<
  PayloadPerson,
  'id' | 'name' | 'startYear' | 'startBlurriness' | 'endYear' | 'endBlurriness' | 'ongoing'
>
export type TimelineTime = Pick<PayloadTime, 'id' | 'name' | 'startYear' | 'endYear' | 'ongoing'>
export type TimelineEventDoc = Pick<PayloadEvent, 'id' | 'name' | 'year'>

export type TimelineQueryData = {
  persons: TimelinePerson[]
  times: TimelineTime[]
  events: TimelineEventDoc[]
}

export type TimelineData = {
  rows: number
  timespans: Timespan[]
  events: TimelineEvent[]
}

export const formatTimelineData = (
  data: TimelineQueryData,
  scale: number,
  filter?: Store['filter'],
): TimelineData => {
  const { showPersons = true, showTimes = true, showEvents = true } = filter || {}

  // TIMESPANS
  const persons = (showPersons && data.persons) || []
  const times = (showTimes && data.times) || []

  const formatedTimespans = [
    ...persons.map((e) =>
      updateTimeProps({
        type: 'person',
        id: String(e.id),
        name: e.name,
        startYear: e.startYear ?? undefined,
        startBlurriness: e.startBlurriness ?? undefined,
        endYear: e.endYear ?? undefined,
        endBlurriness: e.endBlurriness ?? undefined,
        ongoing: e.ongoing ?? undefined,
      }),
    ),
    ...times.map((e) =>
      updateTimeProps({
        type: 'time',
        id: String(e.id),
        name: e.name,
        startYear: e.startYear ?? undefined,
        endYear: e.endYear ?? undefined,
        ongoing: e.ongoing ?? undefined,
      }),
    ),
  ]
  const filteredTimespans = formatedTimespans.filter(showInTimeline)
  const sortetTimespans = arraySort(filteredTimespans, 'startYear')
  const scaledTimespans = scaleNumbers(sortetTimespans, scale, [
    'pixelStart',
    'pixelEnd',
    'pixelDuration',
    'startBlurriness',
    'endBlurriness',
  ])

  // EVENTS
  const events = ((showEvents && data.events) || []).filter((e) => e.year != null)
  const formatedEvents = events.map((e) => updateEventProps(formatEvent(e)))

  // `year` holds the pixel position from here on, so 0 is a valid value.
  const indexedEvents = formatedEvents.map(
    (e, key) =>
      ({
        ...e,
        type: 'event',
        zIndex: formatedEvents.length - key,
        pixelStart: scaleNumber(Number(e.year), scale),
      }) as TimelineEvent,
  )

  const { rows, positionedTimes, positionedEvents } = positionTimes(scaledTimespans, indexedEvents)

  return {
    rows,
    timespans: positionedTimes,
    events: positionedEvents,
  }
}
