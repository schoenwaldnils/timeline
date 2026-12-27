import { TimespanSource } from '@/@types/Timespan'

import { calcTimes } from '../calcTimes'

export const updateTimeProps = (time: TimespanSource) => ({
  ...time,
  ...calcTimes(time),
})
