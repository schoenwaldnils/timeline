import { TimelineCursorView } from './TimelineCursorView'

export default {
  title: 'Timeline Cursor',
  component: TimelineCursorView,
  parameters: {
    chromatic: { disableSnapshot: true },
  },
}

export const TimelineCursor = () => {
  return (
    <div
      style={{
        width: '1500px',
        height: '400px',
        border: '1px solid var(--cb6)',
      }}
    >
      <TimelineCursorView pixelYear={100} scale={1} />
    </div>
  )
}
