import { FC } from 'react'

import { LangSwitchView } from './LangSwitchView'

export default {
  title: 'Lang Switch',
  component: LangSwitchView,
}

const props = {
  toggleIsActive: () => {},
  handleButtonClick: () => {},
  currentLocale: 'en',
}

// The switch only appears in the header, so it needs the header's background.
export const LangSwitch: FC = () => (
  <div style={{ padding: '1rem', backgroundColor: 'var(--Header-backgroundColor)' }}>
    <LangSwitchView {...props} isActive={true} />
  </div>
)
