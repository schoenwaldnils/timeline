'use client'

import './fieldErrors.scss'

import { useConfig, useLocale, useRowLabel } from '@payloadcms/ui'
import { formatAdminURL } from 'payload/shared'
import { useEffect, useState } from 'react'

import { resolveEntryName } from '@/lib/sequenceEntries'
import type { Event } from '@/payload-types'

type Relation = NonNullable<Event['temporalRelations']>[number]

/** New rows are empty, and the target holds only the id of the entry. */
type RowData = {
  relation?: Relation['relation'] | null
  target?: { relationTo: Relation['target']['relationTo']; value?: number | null } | null
}

const CACHE_MS = 60_000
/** `{ de, en }`, or `null` if the entry could not be loaded. */
type Names = Record<string, unknown> | null

const cache = new Map<string, { names: Promise<Names>; loadedAt: number }>()

const fetchNames = async (url: string): Promise<Names> => {
  try {
    const response = await fetch(url, { credentials: 'include' })
    if (!response.ok) return null
    const { name } = (await response.json()) as { name?: Names }
    return name ?? null
  } catch {
    return null
  }
}

/** Rows are mounted again when they are moved. Names expire, because they can be edited meanwhile. */
const loadNames = (url: string): Promise<Names> => {
  const cached = cache.get(url)
  if (cached && Date.now() - cached.loadedAt < CACHE_MS) return cached.names

  const names = fetchNames(url)
  cache.set(url, { names, loadedAt: Date.now() })
  void names.then((result) => {
    if (result === null) cache.delete(url)
  })
  return names
}

/** Lets a collapsed row read like a sentence, e.g. "after: Fall of Samaria". */
export const TemporalRelationRowLabel = () => {
  const { data, rowNumber = 0 } = useRowLabel<RowData | undefined>()
  const { config } = useConfig()
  const { code: locale } = useLocale()
  const [loaded, setLoaded] = useState<{ url: string; names: Names }>()

  const { relation, target } = data ?? {}
  // All languages, because an entry may have a name in the other one only.
  const url =
    target?.value == null
      ? null
      : formatAdminURL({
          apiRoute: config.routes.api,
          path: `/${target.relationTo}/${target.value}?depth=0&select[name]=true&locale=all`,
          serverURL: config.serverURL,
        })

  useEffect(() => {
    if (!url) return
    let isCurrent = true
    void loadNames(url).then((names) => {
      if (isCurrent) setLoaded({ url, names })
    })
    return () => {
      isCurrent = false
    }
  }, [url])

  if (!relation && !url) return <span>{`Temporal relation ${rowNumber + 1}`}</span>

  const isLoaded = url !== null && loaded?.url === url
  const defaultLocale = config.localization ? config.localization.defaultLocale : undefined
  const name = isLoaded
    ? (resolveEntryName(loaded.names, [locale, defaultLocale]) ?? 'unknown entry')
    : '…'

  return <span>{`${relation ?? '…'}: ${name}`}</span>
}
