/** A person or time as it comes from the data, before it is placed on the scale. */
export interface TimespanSource {
  id: string
  type: 'person' | 'time'
  name?: string
  startYear?: number
  endYear?: number
  startBlurriness?: number
  endBlurriness?: number
  ongoing?: boolean
}

export interface Timespan extends TimespanSource {
  startYear: number
  duration: number
  pixelStart: number
  pixelEnd: number
  pixelDuration: number
  rowIndex: number
}
