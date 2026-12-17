import * as migration_20260613_000214_initial from './20260613_000214_initial'
import * as migration_20261202_141818_payload_3_94 from './20261202_141818_payload_3_94'

export const migrations = [
  {
    up: migration_20260613_000214_initial.up,
    down: migration_20260613_000214_initial.down,
    name: '20260613_000214_initial',
  },
  {
    up: migration_20261202_141818_payload_3_94.up,
    down: migration_20261202_141818_payload_3_94.down,
    name: '20261202_141818_payload_3_94',
  },
]
