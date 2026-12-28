import { Logo } from './Logo'

export default {
  title: 'Logo',
  component: Logo,
  parameters: {
    // Added to the 320px mode from `.storybook/preview.tsx`.
    chromatic: { modes: { '1024px': { viewport: 1024 } } },
  },
}

export const Default = () => {
  return <Logo />
}
