import { useRef } from 'react'

import { TimelineEvent } from '@/@types/TimelineEvent.d'
import { Timespan as TimespanType } from '@/@types/Timespan.d'
import { Event } from '@/components/Event'
import { TimelineCursor } from '@/components/TimelineCursor'
import { Timespan } from '@/components/Timespan'
import { USER_SCROLL_POSITION_TIMELINE_KEY } from '@/data/constants'
import { useMousePosition } from '@/hooks/useMousePosition'
import { useSavedScrollPosition } from '@/hooks/useSavedScrollPosition'
import { checkForTouchDevice } from '@/utils/checkForTouchDevice'

import { getTimelineWidth } from './getTimelineWidth'
import css from './Timeline.module.css'
import { TimelineNumbers } from './TimelineNumbers'

interface TimelineViewProps {
  rows: number
  events?: TimelineEvent[]
  timespans?: TimespanType[]
  startYear: number
  endYear: number
  scale?: number
}

export const TimelineView = ({
  rows,
  events = [],
  timespans = [],
  startYear,
  endYear,
  scale = 1,
}: TimelineViewProps) => {
  const ref = useRef<HTMLDivElement>(null)
  const mousePosition = useMousePosition(ref)
  useSavedScrollPosition(USER_SCROLL_POSITION_TIMELINE_KEY)

  const width = getTimelineWidth(startYear, endYear, scale)
  const isTouchDevice = checkForTouchDevice()
  const showCursor = !!(!isTouchDevice && mousePosition.xElement)

  return (
    <div
      className={css.Timeline}
      style={{
        width,
        height: `calc(${rows} * (2em + 5px) + var(--paddingTop))`,
      }}
      ref={ref}
    >
      <TimelineNumbers startYear={startYear} endYear={endYear} scale={scale} />

      <div className={css.Timeline_content}>
        {events.map((event) => (
          <Event {...event} key={event.id} />
        ))}
        {timespans.map((timespan) => (
          <Timespan {...timespan} key={timespan.id} />
        ))}
      </div>
      {showCursor && <TimelineCursor pixelYear={mousePosition.xElement} />}
    </div>
  )
}
