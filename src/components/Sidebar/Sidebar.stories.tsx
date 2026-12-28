import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect } from 'storybook/test'

import { useSidebarStore } from '@/hooks/useSidebarStore'

import { Sidebar as SidebarComponent } from './Sidebar'

const meta = {
  title: 'Sidebar',
  component: SidebarComponent,
  parameters: {
    layout: 'fullscreen',
    // TODO: remove once the green text links have enough contrast (2.6 to 2.75, needs 4.5).
    a11y: { test: 'todo' },
  },
  decorators: [
    // The sidebar sits at the right edge of its container, like in `PageShell`.
    (Story) => (
      <div style={{ position: 'relative', height: '100vh', overflow: 'hidden' }}>
        <Story />
      </div>
    ),
  ],
  beforeEach: () => {
    // The entry comes from `.storybook/mocks/fetchSidebarContent.ts`.
    useSidebarStore.setState({ active: true, type: 'person', id: '1' })
    return () => useSidebarStore.setState({ active: false, type: undefined, id: undefined })
  },
} satisfies Meta<typeof SidebarComponent>

export default meta

export const Sidebar: StoryObj<typeof meta> = {
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole('heading', { name: 'Isaac' })).toBeInTheDocument()
  },
}
