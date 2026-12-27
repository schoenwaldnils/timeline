'use client'

import dynamic from 'next/dynamic'
import { useRef } from 'react'

import { Timeline } from '@/components/Timeline'
import { useScrollPosition } from '@/hooks/useScrollPosition'
import { TimelineQueryData } from '@/utils/objectFormating/formatTimelineData'

import { PageShell } from './PageShell'

const Scaling = dynamic(() => import('../Scaling').then((mod) => mod.Scaling), {
  ssr: false,
})

const ScaleIndicator = dynamic(
  () => import('../Scaling/ScaleIndicator').then((mod) => mod.ScaleIndicator),
  {
    ssr: false,
  },
)

export const Page = ({ timelineData }: { timelineData: TimelineQueryData }) => {
  const ref = useRef<HTMLDivElement>(null)
  const elementRef = useScrollPosition(ref)

  return (
    <PageShell
      contentRef={elementRef}
      controls={
        <>
          <Scaling />
          <ScaleIndicator />
        </>
      }
    >
      <Timeline data={timelineData} containerRef={ref} />
    </PageShell>
  )
}
