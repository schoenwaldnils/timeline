const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]']

/** The database for everyday work, which the tests must never write to. */
const PROTECTED_DATABASE = 'timeline'

/** Returns the connection string only if it is safe to write to that database. */
export const requireTestDatabase = (value: string | undefined): string => {
  if (!value) {
    throw new Error('Set TEST_POSTGRES_URL to a disposable local database to run these tests.')
  }

  const { hostname, pathname, search } = new URL(value)
  const database = decodeURIComponent(pathname.slice(1))

  if (!LOCAL_HOSTS.includes(hostname)) {
    throw new Error('TEST_POSTGRES_URL must point to localhost.')
  }
  // Parameters such as `?host=` would override what was checked here.
  if (search) {
    throw new Error('TEST_POSTGRES_URL must not have query parameters.')
  }
  if (!database || database === PROTECTED_DATABASE) {
    throw new Error(`TEST_POSTGRES_URL must name a database other than "${PROTECTED_DATABASE}".`)
  }

  return value
}
