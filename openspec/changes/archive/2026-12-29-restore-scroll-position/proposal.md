# Proposal

## Why

A reload sends users back to the start of the view, so they lose their place in a wide and tall layout. The Timeline has code that should prevent this, but it listens on the wrong element, and the Sequence has no such code. The gap is also listed in `TODO.md` ("on reload stay at horizontal scroll position").

## What Changes

- The Timeline saves its horizontal and vertical scroll position in the browser and restores both after a reload.
- The Sequence does the same, with its own saved position.
- A position is also restored when a user returns to a view later, for example through the view switch or in a new browser session.
- A position at the edge of one axis, such as scrolled sideways but not down, is restored too. The current code skips it.
- The current scroll code that does not work is replaced, not extended.

Out of scope:

- Keeping the same years in view when the user zooms or resizes the window.
- Syncing the position between devices or browsers.
- Scroll positions inside the sidebar and the search results.

## Capabilities

### New Capabilities

- `scroll-position`: remembering where a user has scrolled to in the Timeline and in the Sequence, and restoring that place.

### Modified Capabilities

None.

## Impact

- **Page shell**: `src/components/Page` (`Page.tsx`, `PageShell.tsx`).
- **Views**: `TimelineView.tsx`, `Timeline.tsx` and `SequenceView.tsx`.
- **Hooks**: `src/hooks/useScrollPosition.ts` and `src/hooks/useScrollStore.ts` are replaced.
- **Browser storage**: two new `localStorage` entries, one per view. The old entry `user_scroll_position` is no longer read.
- **Tests**: new unit and browser tests.
- No change to the database, the API, content fields or dependencies.
