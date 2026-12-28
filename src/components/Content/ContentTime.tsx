import { useTranslations } from 'next-intl'

import { Time } from '@/@types/Time'
import { OurTime } from '@/components/OurTime'
import { RichText } from '@/components/RichText'
import { TableList, TableListItem } from '@/components/TableList'

import { LinkToWOL } from './ContentLinkWol'
import { ContentTemplate } from './ContentTemplate'
import { ContentTemporalRelations } from './ContentTemporalRelations'

export const ContentTime = ({
  id,
  name,
  startYear,
  endYear,
  ongoing,
  duration,
  richText,
  wolLink,
  temporalRelations,
}: Time) => {
  const t = useTranslations()

  return (
    <ContentTemplate title={name} editType="time" editId={id}>
      <TableList>
        <TableListItem title={t('time.start')}>
          {startYear == null ? t('unknown') : OurTime(startYear)}
        </TableListItem>

        <TableListItem title={t('time.end')}>
          {endYear != null ? OurTime(endYear) : ongoing ? t('time.ongoing') : t('unknown')}
        </TableListItem>

        {duration != null && (
          <TableListItem title={t('time.duration')}>
            {duration} {t('time.year', { count: duration })}
          </TableListItem>
        )}

        <ContentTemporalRelations relations={temporalRelations} />
      </TableList>

      {richText && <RichText content={richText} />}

      {wolLink && <LinkToWOL wolLink={wolLink} />}
    </ContentTemplate>
  )
}
