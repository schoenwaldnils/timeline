import '../src/components/GlobalStyles/index.css'

import type { Decorator, Preview } from '@storybook/nextjs-vite'
import { NextIntlClientProvider } from 'next-intl'
import { useLayoutEffect } from 'react'

import { Theme } from '@/@types/Theme'
import { useStore } from '@/hooks/useStore'
import { i18n, type Locale } from '@/i18n-config'
import de from '@/messages/de.json'
import en from '@/messages/en.json'

const messages = { de, en }

/** Sets language and theme from the toolbar, never from the browser or the system. */
const AppContext: Decorator = (Story, { globals }) => {
  const locale = globals.locale as Locale
  const theme = globals.theme as Theme

  useLayoutEffect(() => {
    useStore.setState({ locale, theme })
    const root = document.documentElement
    root.lang = locale
    root.classList.toggle('dark', theme === Theme.Dark)
    root.classList.toggle('light', theme === Theme.Light)
  }, [locale, theme])

  return (
    <NextIntlClientProvider locale={locale} messages={messages[locale]} timeZone="UTC">
      <Story />
    </NextIntlClientProvider>
  )
}

const preview: Preview = {
  decorators: [AppContext],
  initialGlobals: { locale: i18n.defaultLocale, theme: Theme.Light },
  globalTypes: {
    locale: {
      description: 'Language',
      toolbar: {
        icon: 'globe',
        dynamicTitle: true,
        items: [
          { value: 'en', title: 'English' },
          { value: 'de', title: 'Deutsch' },
        ],
      },
    },
    theme: {
      description: 'Theme',
      toolbar: {
        icon: 'mirror',
        dynamicTitle: true,
        items: [
          { value: Theme.Light, title: 'Light' },
          { value: Theme.Dark, title: 'Dark' },
        ],
      },
    },
  },
  parameters: {
    nextjs: {
      appDirectory: true,
      navigation: { pathname: '/en' },
    },
    a11y: {
      // Violations fail `pnpm test:stories`.
      test: 'error',
      options: {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
      },
    },
    // Options of the visual tests addon, which keeps Chromatic's parameter name.
    chromatic: {
      // Many components are positioned absolutely and reach outside the story root.
      captureTarget: 'page',
      modes: { '320px': { viewport: 320 } },
    },
  },
}

export default preview
