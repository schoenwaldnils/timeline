import { YEARS_AFTER_ZERO, YEARS_BEFORE_ZERO } from '@/data/constants'

interface Props {
  startYear?: number | null
  endYear?: number | null
  ongoing?: boolean | null
}

export const calcTimes = ({
  startYear,
  endYear,
  ongoing,
}: Props):
  | {
      pixelStart: number
      pixelEnd: number
      duration: number
      pixelDuration: number
    }
  | {
      pixelStart: number
    }
  | null => {
  const correctedEndYear = ongoing ? YEARS_AFTER_ZERO : endYear
  let pixelStart: number
  let pixelEnd: number

  if (startYear == null) {
    return null
  }

  pixelStart = startYear + YEARS_BEFORE_ZERO

  if (startYear >= 0) {
    pixelStart -= 1
  }

  if (correctedEndYear == null) {
    return {
      pixelStart,
    }
  }

  pixelEnd = correctedEndYear + YEARS_BEFORE_ZERO
  pixelEnd += 1

  if (correctedEndYear > 0) {
    pixelEnd -= 1
  }

  return {
    pixelStart,
    pixelEnd,
    duration: startYear - correctedEndYear,
    pixelDuration: pixelEnd - pixelStart,
  }
}

export function pixelToYear(pixel: number): number {
  const year = pixel - YEARS_BEFORE_ZERO

  if (year >= 0) {
    return year + 1
  }

  return year
}
