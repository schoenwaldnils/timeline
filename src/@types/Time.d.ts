import type { RichTextContent } from './RichText.d'
import type { TemporalRelation } from './TemporalRelation.d'

export type Time = {
  id: string
  name?: string
  startYear?: number
  endYear?: number
  duration?: number
  ongoing?: boolean
  richText?: RichTextContent
  image?: {
    src: string
    width: number
    height: number
  }
  wolLink?: string
  temporalRelations?: TemporalRelation[]
}
