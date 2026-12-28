import type { CheckboxFieldValidation, NumberFieldSingleValidation } from 'payload'

type SpanYears = {
  startYear?: number | null
  endYear?: number | null
  ongoing?: boolean | null
}

export const startsAfterEnd = ({ startYear, endYear }: SpanYears): boolean =>
  typeof startYear === 'number' && typeof endYear === 'number' && startYear > endYear

export const isOngoingWithEnd = ({ ongoing, endYear }: SpanYears): boolean =>
  !!ongoing && typeof endYear === 'number'

export const validateStartYear: NumberFieldSingleValidation = (value, { data }) =>
  startsAfterEnd({ ...(data as SpanYears), startYear: value })
    ? 'Start year cannot be after end year'
    : true

export const validateEndYear: NumberFieldSingleValidation = (value, { data }) => {
  const years = { ...(data as SpanYears), endYear: value }
  if (startsAfterEnd(years)) return 'End year cannot be before start year'
  if (isOngoingWithEnd(years)) return 'An ongoing entry cannot have an end year'
  return true
}

export const validateOngoing: CheckboxFieldValidation = (value, { data }) =>
  isOngoingWithEnd({ ...(data as SpanYears), ongoing: value })
    ? 'An entry with an end year cannot be ongoing'
    : true
