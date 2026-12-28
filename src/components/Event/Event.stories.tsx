import { Event } from './Event'

export default {
  title: 'Event',
  component: Event,
}

// The content is positioned absolutely, so the container needs a height of its own.
export const Default = () => (
  <div style={{ height: '4rem' }}>
    <Event type="event" id="test" pixelStart={50} name="Test Event" />
  </div>
)
