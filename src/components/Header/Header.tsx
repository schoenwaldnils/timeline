'use client'

import { Filter } from '@/components/Filter'
import { LangSwitch } from '@/components/LangSwitch'
import { Logo } from '@/components/Logo'
import { Search } from '@/components/Search'
import { ViewSwitch } from '@/components/ViewSwitch'

import css from './Header.module.css'

export const Header = () => (
  <header className={css.Header}>
    <div className={css.Header_start}>
      <Logo />
      <div className={css.Header_views}>
        <ViewSwitch />
      </div>
    </div>
    <nav className={css.Header_nav}>
      <Search />
      <Filter />
      <LangSwitch />
    </nav>
  </header>
)
