# Tasks

## 1. Timeline

- [x] 1.1 Add `tests/e2e/scroll-position.spec.ts` with the reload scenarios for the Timeline (both axes, one axis only, back to the start). Use a viewport small enough that the sample entries scroll on both axes, and assert that the position before the reload is not zero. Verify that the "both axes" test fails on the current code because the position is lost.
- [x] 1.2 Add the two storage keys to `src/data/constants.ts` and create `src/hooks/useSavedScrollPosition.ts` with the scroll container context. Verify with a unit test: it restores both axes, saves on scroll, ignores missing and damaged values, and does nothing without a container.
- [x] 1.3 Provide the scroll container from `PageShell` as described in `design.md` and call the hook in `TimelineView`. Verify that the tests from 1.1 pass.
- [x] 1.4 Move the root ref into `TimelineView`; remove the props `containerRef` and `contentRef`, the files `useScrollPosition.ts` and `useScrollStore.ts`, and the constant `USER_SCROLL_POSITION_KEY`. Verify that a search for these names in `src` and `tests` finds nothing, `pnpm test:types` passes, and the year cursor still follows the mouse in the browser.

## 2. Sequence

- [x] 2.1 Add the reload scenarios for the Sequence to the browser test and call the hook in `SequenceView`. Verify that the tests fail before and pass after the hook is added, and that `tests/unit/Sequence.test.tsx` still passes.
- [x] 2.2 Add browser tests for independent positions, the return through the view switch, a new tab, a damaged saved value and a position beyond the content. Verify that all of them pass.

## 3. Integration

- [x] 3.1 Mark "on reload stay at horizontal scroll position" as done in `TODO.md`, and compare the proposal, design and spec with the final code. Verify that file names, storage keys and behaviour match.
- [x] 3.2 Reload both views in a real browser and record the performance while scrolling the Timeline. Verify that there is no visible jump on load and that saving causes no long tasks (over 50 ms).
- [x] 3.3 Run `pnpm lint-fix`, `pnpm test` and `pnpm test:stories`. Verify that all pass.
