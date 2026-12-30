'use client'

import dynamic from 'next/dynamic'

import { Timeline } from '@/components/Timeline'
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
  return (
    <PageShell
      controls={
        <>
          <Scaling />
          <ScaleIndicator />
        </>
      }
    >
      <Timeline data={timelineData} />
    </PageShell>
  )
}
