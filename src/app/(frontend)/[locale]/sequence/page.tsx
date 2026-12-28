import type { Metadata } from 'next'
import { getLocale, getTranslations } from 'next-intl/server'

import { PageShell } from '@/components/Page'
import { Sequence } from '@/components/Sequence'
import { fetchSequenceData } from '@/lib/fetchSequenceData'

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations('ui')

  return { title: `${t('view-sequence')} | Timeline` }
}

export default async function SequencePage() {
  const locale = await getLocale()
  const entries = await fetchSequenceData(locale)

  return (
    <PageShell>
      <Sequence entries={entries} />
    </PageShell>
  )
}
