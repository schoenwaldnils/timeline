import { cleanup, render, screen } from '@testing-library/react'
import { usePathname } from 'next/navigation'
import { NextIntlClientProvider } from 'next-intl'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'

import { ViewSwitch } from '@/components/ViewSwitch'
import type { Locale } from '@/i18n-config'
import de from '@/messages/de.json'
import en from '@/messages/en.json'

vi.mock('next/navigation', () => ({ usePathname: vi.fn() }))

const renderAt = (pathname: string, locale: Locale) => {
  vi.mocked(usePathname).mockReturnValue(pathname)
  return render(
    <NextIntlClientProvider locale={locale} messages={{ de, en }[locale]}>
      <ViewSwitch />
    </NextIntlClientProvider>,
  )
}

const getCurrent = () =>
  screen
    .getAllByRole('link')
    .filter((link) => link.getAttribute('aria-current') === 'page')
    .map((link) => link.getAttribute('aria-label'))

afterEach(cleanup)

describe('ViewSwitch', () => {
  it('marks the Timeline on the start page', () => {
    renderAt('/en', 'en')
    expect(getCurrent()).toEqual(['Timeline'])
  })

  it('marks the Sequence on its page', () => {
    renderAt('/de/sequence', 'de')
    expect(getCurrent()).toEqual(['Abfolge'])
  })

  it('keeps the language', () => {
    renderAt('/de', 'de')
    expect(screen.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
      '/de',
      '/de/sequence',
    ])
  })

  it('is a named navigation without accessibility violations', async () => {
    const { container } = renderAt('/en', 'en')
    expect(screen.getByRole('navigation', { name: 'change view' })).toBeDefined()
    const { violations } = await axe(container)
    expect(violations).toEqual([])
  })
})
