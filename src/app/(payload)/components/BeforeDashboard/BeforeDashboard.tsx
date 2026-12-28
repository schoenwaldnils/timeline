import './BeforeDashboard.scss'

import { Banner } from '@payloadcms/ui/elements/Banner'
import Link from 'next/link'
import type { Payload, ServerProps } from 'payload'
import { formatAdminURL } from 'payload/shared'

import { loadSequenceEntries } from '@/lib/sequenceEntries'
import { createSequenceReport, type SequenceReport } from '@/lib/sequenceReport'
import type { SequenceEntry } from '@/utils/sequence'

const UNNAMED = 'Unnamed entry'

const listNames = (entries: SequenceEntry[]): string =>
  entries.map(({ key, name }) => `"${name || UNNAMED}" (${key})`).join(', ')

/** Both can only occur if data bypassed the admin, so they are worth a look at the server, too. */
const logProblems = ({ logger }: Payload, { contradictions, missingTargets }: SequenceReport) => {
  contradictions.forEach(({ text, entries }) => {
    logger.warn(`Contradiction in temporal relations: ${text} Entries: ${listNames(entries)}`)
  })
  if (missingTargets.length > 0) {
    logger.warn(`Temporal relations without a target: ${listNames(missingTargets)}`)
  }
}

type EntryLinksProps = { adminRoute: string; entries: SequenceEntry[] }

const EntryLinks = ({ adminRoute, entries }: EntryLinksProps) => (
  <ul className="BeforeDashboard-entries">
    {entries.map(({ id, key, name, type }) => (
      <li key={key}>
        <Link href={formatAdminURL({ adminRoute, path: `/collections/${type}/${id}` })}>
          {name || UNNAMED}
        </Link>
      </li>
    ))}
  </ul>
)

/** Shows editors which temporal relations need attention. */
export const BeforeDashboard = async ({ locale, payload }: ServerProps) => {
  const entries = await loadSequenceEntries({ payload, locale: locale?.code })
  const report = createSequenceReport(entries)
  const { contradictions, missingTargets, hidden } = report
  const adminRoute = payload.config.routes.admin

  logProblems(payload, report)

  const hasProblems = contradictions.length + missingTargets.length + hidden.length > 0

  return (
    <section aria-labelledby="before-dashboard-title" className="BeforeDashboard">
      <h2 className="BeforeDashboard-title" id="before-dashboard-title">
        Temporal relations
      </h2>

      {!hasProblems && (
        <Banner className="BeforeDashboard-banner" type="success">
          Nothing to fix. All temporal relations fit together.
        </Banner>
      )}

      {contradictions.length > 0 && (
        <Banner className="BeforeDashboard-banner" type="error">
          <h3 className="BeforeDashboard-heading">Contradictions</h3>
          <p className="BeforeDashboard-hint">These statements cannot all be true together.</p>
          <ul className="BeforeDashboard-contradictions">
            {contradictions.map(({ text, entries: involved }) => (
              <li key={involved.map(({ key }) => key).join()}>
                {text}
                <EntryLinks adminRoute={adminRoute} entries={involved} />
              </li>
            ))}
          </ul>
        </Banner>
      )}

      {missingTargets.length > 0 && (
        <Banner className="BeforeDashboard-banner" type="warning">
          <h3 className="BeforeDashboard-heading">Relations without a target</h3>
          <p className="BeforeDashboard-hint">
            The other entry no longer exists. Choose a new one or remove the relation.
          </p>
          <EntryLinks adminRoute={adminRoute} entries={missingTargets} />
        </Banner>
      )}

      {hidden.length > 0 && (
        <Banner className="BeforeDashboard-banner">
          <h3 className="BeforeDashboard-heading">Hidden in the Sequence</h3>
          <p className="BeforeDashboard-hint">
            These entries have relations, but none of them leads to an entry with a year.
          </p>
          <EntryLinks adminRoute={adminRoute} entries={hidden} />
        </Banner>
      )}
    </section>
  )
}
