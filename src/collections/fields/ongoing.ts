import type { CheckboxField } from 'payload'

import { validateOngoing } from './years'

/** A missing end year means "unknown". Only this checkbox says that there is no end yet. */
export const ongoingField: CheckboxField = {
  name: 'ongoing',
  type: 'checkbox',
  defaultValue: false,
  admin: {
    description: 'Has not ended yet. Leave the end year empty.',
  },
  validate: validateOngoing,
}
