import { requireTestDatabase } from './testDatabase'

// Runs before a test file imports the Payload config, which reads these variables on import.
process.env.POSTGRES_URL = requireTestDatabase(process.env.TEST_POSTGRES_URL)
process.env.DISABLE_ALGOLIA = 'true'
process.env.PAYLOAD_SECRET = 'integration-tests'
