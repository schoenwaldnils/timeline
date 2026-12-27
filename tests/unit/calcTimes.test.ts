import { describe, expect, it } from 'vitest'

import { YEARS_AFTER_ZERO } from '@/data/constants'
import { calcTimes } from '@/utils/calcTimes'

describe('calcTimes', () => {
  it.each([
    [-4026, -3096, { pixelStart: 174, pixelEnd: 1105, duration: -930, pixelDuration: 931 }],
    [29, 33, { pixelStart: 4228, pixelEnd: 4233, duration: -4, pixelDuration: 5 }],
    [-2, 29, { pixelStart: 4198, pixelEnd: 4229, duration: -31, pixelDuration: 31 }],
  ])('places %i to %i', (startYear, endYear, expected) => {
    expect(calcTimes({ startYear, endYear })).toEqual(expected)
  })

  it('treats year 0 as a year, not as missing', () => {
    expect(calcTimes({ startYear: 0, endYear: 0 })).toEqual({
      pixelStart: 4199,
      pixelEnd: 4201,
      duration: 0,
      pixelDuration: 2,
    })
  })

  it('runs an ongoing entry to the end of the scale', () => {
    expect(calcTimes({ startYear: 33, ongoing: true })).toEqual({
      pixelStart: 4232,
      pixelEnd: YEARS_AFTER_ZERO + 4200,
      duration: 33 - YEARS_AFTER_ZERO,
      pixelDuration: YEARS_AFTER_ZERO + 4200 - 4232,
    })
  })

  it.each([undefined, null])('has no end if the end year is %s and not ongoing', (endYear) => {
    expect(calcTimes({ startYear: -10, endYear, ongoing: false })).toEqual({ pixelStart: 4190 })
  })

  it.each([undefined, null])('returns null if the start year is %s', (startYear) => {
    expect(calcTimes({ startYear, endYear: 5, ongoing: true })).toBeNull()
  })
})
