import config from '@payload-config'
import { getPayload } from 'payload'

import { i18n } from '@/i18n-config'
import { fetchContentData } from '@/lib/fetchContentData'
import { sidebarEntryTypes } from '@/lib/sidebarCache'

export const dynamic = 'force-static'

export async function generateStaticParams() {
  const payload = await getPayload({ config })
  const paths = await Promise.all(
    sidebarEntryTypes.map(async (type) => {
      const { docs } = await payload.find({
        collection: type,
        depth: 0,
        pagination: false,
        select: { name: true },
      })

      return docs.flatMap(({ id }) =>
        i18n.locales.map((locale) => ({ locale, type, id: String(id) })),
      )
    }),
  )

  return paths.flat()
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ locale: string; type: string; id: string }> },
) {
  const { locale, type, id } = await params
  const data = await fetchContentData(type, id, locale)

  return data ? Response.json(data) : Response.json(null, { status: 404 })
}
