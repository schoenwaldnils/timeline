# Design

## Context

See `proposal.md` for the motivation. These facts describe the code before the change. The browser tests of task 1.1 confirmed that both axes were lost on a reload.

- `PageShell` renders the element that scrolls: `.Page_content` with `overflow: auto`. The window itself does not scroll.
- `useScrollPosition` expects a scroll container and the content inside it. `Page.tsx` passes them the wrong way round: the "container" is the root of `TimelineView`, which never scrolls, and the "content" is `.Page_content`. The hook therefore gets no scroll events.
- Its effect would also run too early. `TimelineView` and `SequenceView` load with `ssr: false`, so the container is empty when `Page` mounts.
- `positionNotNull` requires both axes to be non-zero.
- The hook would write every scroll event to a Zustand store that it also subscribes to. Each event would re-render `Page` and call `scrollTo` again.
- `sequence/page.tsx` is a server component, so it cannot create a ref and pass it to `PageShell`.
- Zoom and filter are already saved in `localStorage` and read before the views render, so the Timeline has the same width after a reload.

## Goals / Non-Goals

**Goals:**

- One mechanism for both views.
- Restore before the browser paints the view, so it does not visibly jump.
- Scrolling causes no React render.

**Non-Goals:**

- Saving a position as a year or an entry instead of pixels.
- Handling browsers that block `localStorage`. The theme, filter and zoom stores already read it without protection, so this would need its own change.

## Decisions

### The view restores its own position

A new hook `useSavedScrollPosition(storageKey)` is called in `TimelineView` and in `SequenceView`. When their layout effect runs, their content is in the DOM with its final size, so the container can scroll to the saved place.

Alternative: restore from `PageShell` and wait for the content with a `ResizeObserver`. Rejected, because it has to guess when the content is complete.

### `PageShell` provides the container through a context

`PageShell` keeps the scroll container in state, set through a callback ref, and provides it through a context. This works for the server-rendered Sequence page, because `PageShell` is a client component.

The context holds the element, not a ref object. On a switch between views, the view and the shell can mount in one commit. React then runs the layout effect of the view before it attaches the ref of the surrounding container, so a ref object would still be empty. With state, the effect runs again as soon as the element exists, still before the paint.

Without a surrounding `PageShell`, as in stories and unit tests, the context is `null` and the hook does nothing.

Alternative: find the container with `closest()` or `parentElement`. Rejected, because it ties the views to the markup of the shell.

### Read and write the scroll offsets directly

The hook reads `scrollLeft` and `scrollTop` of the container and restores them with `scrollTo()`, always without an animation. The old code derived the position from `getBoundingClientRect()`, which also contains the offset of the header. The browser limits values beyond the content by itself.

### Save on each scroll event, without a store

A passive `scroll` listener writes the position to `localStorage`. It is added after the position is restored and removed when the view unmounts. No component displays the position, so no Zustand store is needed.

The value is two numbers, and browsers send at most one scroll event per frame. Saving directly means a reload in the middle of a scroll loses nothing. Alternative: a delayed write with a flush on `pagehide`. Rejected until a measurement shows that it is needed.

### `localStorage` with one key per view

The keys are `user_scroll_position_timeline` and `user_scroll_position_sequence`, defined in `src/data/constants.ts`. `localStorage` matches how theme, filter and zoom are saved, and it keeps the position after the tab is closed. `sessionStorage` would only cover reloads.

The old key is not reused, because its values may stem from the earlier calculation and belong to no particular view.

A saved value counts only if it parses as JSON and has a finite number for `left` and `top`. Anything else is ignored.

### Both languages share a position

The key does not contain the language. The Timeline has the same size in both. In the Sequence, widths depend on the length of the names, so after a language change the same position can show slightly different entries. A reload keeps the language and is exact.

### `TimelineView` owns its root ref

After this change, the ref that `Page` passes down only serves the mouse position inside `TimelineView`. It moves there, and the prop `containerRef` is removed from `Timeline` and `TimelineView`. The prop `contentRef` of `PageShell` is removed too. Its misleading name is what allowed the mix-up.

## Risks / Trade-offs

- **Pixels do not follow the content:** After a zoom, the same offset shows other years. → This is how zooming works today and it is out of scope. A reload keeps the zoom.
- **Two tabs share one saved position:** The tab that scrolled last wins. → Accepted, as for the zoom level.
- **Next.js changes the scroll position on navigation:** → A browser test covers the return through the view switch.
- **Frequent writes slow down scrolling:** → Measured in task 3.2 on the development server with 541 persons, 15 times and 22 events: 240 scroll steps in each view, at most 0.2 ms per write, no long tasks, and the same median frame time (16.7 ms) as without saving.

## Migration Plan

No migration. Users start at the beginning of each view until they scroll. To roll back, revert the change; the new storage entries are then unused and harmless.
