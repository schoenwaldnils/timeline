'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { MdStraighten, MdViewTimeline } from 'react-icons/md'

import css from './ViewSwitch.module.css'

const views = [
  { label: 'ui.view-timeline', path: '', Icon: MdStraighten },
  { label: 'ui.view-sequence', path: '/sequence', Icon: MdViewTimeline },
]

/** Links to the views of the site in the current language. */
export const ViewSwitch = () => {
  const t = useTranslations()
  const locale = useLocale()
  const pathname = usePathname()

  return (
    <nav className={css.ViewSwitch} aria-label={t('ui.change-view')}>
      {views.map(({ label, path, Icon }) => {
        const href = `/${locale}${path}`

        return (
          <Link
            key={href}
            className={css.ViewSwitch_link}
            href={href}
            // The text is hidden on phones, where only the icon is left.
            aria-label={t(label)}
            aria-current={pathname === href ? 'page' : undefined}
          >
            <Icon className={css.ViewSwitch_icon} aria-hidden="true" />
            <span className={css.ViewSwitch_text}>{t(label)}</span>
          </Link>
        )
      })}
    </nav>
  )
}
