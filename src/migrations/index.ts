import * as migration_20260613_000214_initial from './20260613_000214_initial'
import * as migration_20261202_141818_payload_3_94 from './20261202_141818_payload_3_94'
import * as migration_20261227_213318_temporal_relations from './20261227_213318_temporal_relations'
import * as migration_20261229_110005_payload_mcp from './20261229_110005_payload_mcp'
import * as migration_20261229_150312_payload_mcp_persons_times from './20261229_150312_payload_mcp_persons_times'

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
  {
    up: migration_20261227_213318_temporal_relations.up,
    down: migration_20261227_213318_temporal_relations.down,
    name: '20261227_213318_temporal_relations',
  },
  {
    up: migration_20261229_110005_payload_mcp.up,
    down: migration_20261229_110005_payload_mcp.down,
    name: '20261229_110005_payload_mcp',
  },
  {
    up: migration_20261229_150312_payload_mcp_persons_times.up,
    down: migration_20261229_150312_payload_mcp_persons_times.down,
    name: '20261229_150312_payload_mcp_persons_times',
  },
]
