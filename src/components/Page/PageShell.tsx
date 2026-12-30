'use client'

import { type ReactNode, useState } from 'react'

import { Header } from '@/components/Header'
import { Sidebar } from '@/components/Sidebar'
import { ScrollContainerContext } from '@/hooks/useSavedScrollPosition'

import { Config } from './Config'
import css from './Page.module.css'

interface PageShellProps {
  children: ReactNode
  /** Controls shown below the theme switch, for example the zoom buttons. */
  controls?: ReactNode
}

/** Header, scroll container, theme switch and sidebar around a view. */
export const PageShell = ({ children, controls }: PageShellProps) => {
  const [scrollContainer, setScrollContainer] = useState<HTMLDivElement | null>(null)

  return (
    <div className={css.Page}>
      <Header />
      <div className={css.Page_content} ref={setScrollContainer}>
        <ScrollContainerContext value={scrollContainer}>{children}</ScrollContainerContext>

        <Config className={css.Page_config}>{controls}</Config>
      </div>
      <aside className={css.Page_sidebar}>
        <Sidebar />
      </aside>
    </div>
  )
}
