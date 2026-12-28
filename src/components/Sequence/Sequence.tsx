'use client'

import dynamic from 'next/dynamic'

// The positions depend on measured text and the stored filter, which only the browser knows.
export const Sequence = dynamic(() => import('./SequenceView').then((mod) => mod.SequenceView), {
  ssr: false,
})
