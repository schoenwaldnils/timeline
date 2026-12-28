import { describe, expect, it } from 'vitest'

import {
  formatTimelineData,
  type TimelineQueryData,
} from '@/utils/objectFormating/formatTimelineData'

const data: TimelineQueryData = {
  persons: [
    { id: 1, name: 'Ongoing person', startYear: 33, ongoing: true },
    { id: 2, name: 'Unknown end', startYear: 33, endYear: null },
    { id: 3, name: 'Undated', startYear: null, ongoing: true },
    { id: 4, name: 'Pixel zero', startYear: -4200, endYear: -4000 },
  ],
  times: [
    { id: 1, name: 'Ongoing time', startYear: 100, ongoing: true },
    { id: 2, name: 'Unknown end', startYear: 100, endYear: null, ongoing: false },
    { id: 3, name: 'Closed time', startYear: -100, endYear: 0 },
  ],
  events: [
    { id: 1, name: 'At pixel zero', year: -4200 },
    { id: 2, name: 'Year zero', year: 0 },
    { id: 3, name: 'Undated', year: null },
    { id: 4, name: 'No year' },
  ],
}

describe('formatTimelineData', () => {
  const { timespans, events } = formatTimelineData(data, 1)

  it('shows only persons and times with a known start and end', () => {
    expect(timespans.map(({ name }) => name).sort()).toEqual([
      'Closed time',
      'Ongoing person',
      'Ongoing time',
      'Pixel zero',
    ])
  })

  it('keeps a start at pixel 0', () => {
    expect(timespans.find(({ name }) => name === 'Pixel zero')?.pixelStart).toBe(0)
  })

  it('drops events without a year, but not those at year or pixel 0', () => {
    expect(events.map(({ name, pixelStart }) => [name, pixelStart])).toEqual([
      ['At pixel zero', 0],
      ['Year zero', 4199],
    ])
  })
})
