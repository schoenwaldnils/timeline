'use client'

import dynamic from 'next/dynamic'
import type { ReactNode } from 'react'

const ThemeSwitch = dynamic(() => import('../ThemeSwitch').then((mod) => mod.ThemeSwitch), {
  ssr: false,
})

export const Config = ({ className, children }: { className?: string; children?: ReactNode }) => (
  <div className={className}>
    <ThemeSwitch />
    {children}
  </div>
)
