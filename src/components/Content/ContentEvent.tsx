import { useTranslations } from 'next-intl'

import { Event } from '@/@types/Event.d'
import { OurTime } from '@/components//OurTime'
import { TableList, TableListItem } from '@/components/TableList'

import { LinkToWOL } from './ContentLinkWol'
import { ContentTemplate } from './ContentTemplate'
import { ContentTemporalRelations } from './ContentTemporalRelations'

export const ContentEvent = ({ id, name, year, wolLink, temporalRelations }: Event) => {
  const t = useTranslations()

  return (
    <ContentTemplate title={name} editType="event" editId={id}>
      <TableList>
        <TableListItem title={t('time.year', { count: 1 })}>
          {year == null ? t('unknown') : OurTime(year)}
        </TableListItem>

        <ContentTemporalRelations relations={temporalRelations} />
      </TableList>

      {wolLink && <LinkToWOL wolLink={wolLink} />}
    </ContentTemplate>
  )
}
