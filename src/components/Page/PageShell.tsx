'use client'

import type { ReactNode, Ref } from 'react'

import { Header } from '@/components/Header'
import { Sidebar } from '@/components/Sidebar'

import { Config } from './Config'
import css from './Page.module.css'

interface PageShellProps {
  children: ReactNode
  /** Controls shown below the theme switch, for example the zoom buttons. */
  controls?: ReactNode
  /** The scroll container. */
  contentRef?: Ref<HTMLDivElement>
}

/** Header, scroll container, theme switch and sidebar around a view. */
export const PageShell = ({ children, controls, contentRef }: PageShellProps) => (
  <div className={css.Page}>
    <Header />
    <div className={css.Page_content} ref={contentRef}>
      {children}

      <Config className={css.Page_config}>{controls}</Config>
    </div>
    <aside className={css.Page_sidebar}>
      <Sidebar />
    </aside>
  </div>
)
