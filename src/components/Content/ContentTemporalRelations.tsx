import orderBy from 'lodash/orderBy'
import uniqBy from 'lodash/uniqBy'
import { useLocale, useTranslations } from 'next-intl'

import type { TemporalRelation } from '@/@types/TemporalRelation.d'
import { TableListItem } from '@/components/TableList'
import { LI, TextButton, UL } from '@/components/Typography'
import { useSidebarStore } from '@/hooks/useSidebarStore'

/** One table row per direction. Must be rendered inside a `TableList`. */
export const ContentTemporalRelations = ({
  relations = [],
}: {
  relations?: TemporalRelation[]
}) => {
  const t = useTranslations('temporal-relations')
  const locale = useLocale()
  const setSidebar = useSidebarStore((state) => state.setSidebar)

  const unique = uniqBy(relations, ({ relation, type, id }) => `${relation}:${type}:${id}`)
  const sorted = orderBy(unique, [({ name }) => name.toLocaleLowerCase(locale)])

  const renderEntry = ({ type, id, name }: TemporalRelation) => (
    <TextButton onClick={() => setSidebar({ type, id })}>{name}</TextButton>
  )

  return (['before', 'while', 'after'] as const).map((direction) => {
    const entries = sorted.filter(({ relation }) => relation === direction)
    if (!entries.length) return null

    return (
      <TableListItem key={direction} title={t(direction)}>
        {entries.length === 1 ? (
          renderEntry(entries[0])
        ) : (
          <UL>
            {entries.map((entry) => (
              <LI key={`${entry.type}-${entry.id}`}>{renderEntry(entry)}</LI>
            ))}
          </UL>
        )}
      </TableListItem>
    )
  })
}
