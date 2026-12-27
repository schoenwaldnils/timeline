import type { RichTextContent } from './RichText.d'
import type { TemporalRelation } from './TemporalRelation.d'

export interface Event {
  id: string
  year?: number
  name: string
  image?: {
    src: string
    width: number
    height: number
  }
  richText?: RichTextContent
  wolLink?: string
  temporalRelations?: TemporalRelation[]
}
