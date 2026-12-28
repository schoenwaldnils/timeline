# Sequence view with temporal relations

Status: specified and implemented on 2026-12-27, released on 2026-12-28. Terms follow [GLOSSARY.md](../../GLOSSARY.md).

## Goal

Entries without years can be placed in time through temporal relations to other entries. A new view, the **Sequence** (German "Abfolge"), shows the order of entries instead of a scale. The existing Timeline keeps its layout.

## Decisions

### Data

- Person, Time and Event share the same field `temporalRelations`, an array. Each row has a required `relation` (`before`, `while`, `after`) and a required `target` (one person, time or event).
- A relation reads from the entry being edited: "this entry is after the selected entry".
- It is stored on one side only. The other direction is derived.
- An entry can have several relations, but none to itself and only one per target.
- Every year is optional. An entry with neither a year nor a relation can be saved.
- A missing end year means "unknown end". "Ongoing" is an explicit checkbox `ongoing` on Person and Time. It replaces `stillActive` on Person.
- Spouse and child links do not count as temporal relations.

### Meaning

- **before**: the entry has ended by the time the target starts. **after**: the entry starts when the target is over, or later. Both may share that year.
- **while**: both overlap at least partly.
- An event happens in a single year. An undated event "while" two entries that lie years apart is therefore a contradiction. Within its year, entries can still follow each other during the event.
- An approximate year counts as a range: `startYear` to `startYear + startBlurriness`, and `endYear - endBlurriness` to `endYear`.

### Validation

- Saving is blocked if the saved entry takes part in a contradiction. This applies to every change that affects the order: relations, years, approximate ranges and `ongoing`. The message names the entries involved and appears at the changed field.
- A contradiction is one of these:
  - a circle in the order of starts and ends that contains at least one before or after relation (A after B, B after C, C after A)
  - an order that no year within the known years and ranges can satisfy
  - an entry placed after an ongoing entry
- Valid, although the entries form a loop: A while C, B while C, A after B. Both can lie in C one after the other.
- For Person and Time, a start year after the end year is rejected, and so is `ongoing` together with an end year.
- An existing contradiction elsewhere does not block saving an unrelated entry. An entry takes part in a contradiction only if the contradiction needs one of its relations. If several contradictions are entangled, one may only show up after another is solved.
- Bulk edit and bulk delete are turned off for Person, Time and Event.
- Deleting an entry removes all temporal relations pointing to it.

### Info for editors

The admin dashboard shows a panel instead of the default Payload welcome text. It is computed on load and links to each affected entry:

1. contradictions, with the entries involved
2. relations without a target
3. entries that have relations but no path to a dated entry, so they stay hidden

Items 1 and 2 normally occur only if data bypassed the admin. One exception: the event year 2020 stands for the current year, so a contradiction can appear at the turn of a year without an edit. Items 1 and 2 are also written to the server log.

### Sequence view

- Own page at `/[locale]/sequence`, with a "Timeline | Sequence" switch in the header (icons only on phones). No zoom buttons on this page.
- Shows all dated entries, plus undated entries connected to a dated one directly or through a chain.
- Position shows order only. Every start and every end keeps its order, and gaps between years take no space. An entry that comes later sits further right; overlapping entries sit in different rows.
- "One below the other" means "overlaps, or the order is unknown".
- Two bands: times on top, events and persons mixed below. Each band fills the first free row from left to right.
- An entry is at least as wide as its label: start year, name, end year. Events show one year. An event is wider than its label only if it overlaps several entries that follow each other within its year.
- BCE years keep the minus sign. Approximate years use the middle of their range, as in the sidebar. The fade marks them, so they get no "\~".
- Ongoing entries run to the right end and show "→".
- To the right of the last entries there is always free space as wide as the sidebar, so they can be scrolled into view while it is open. The Timeline has such space too, because its scale runs to the year 2400. (Added on 2026-12-28.)
- An unknown or approximate start or end fades out on that side. The label stays on the solid part.
- With "after" only, an entry sits directly right of its target; with "before" only, directly left of it; with "while", it starts in line with it.
- If a relation and an approximate year disagree, the relation decides the order.
- A relation that cannot be satisfied is ignored. The page never fails because of it.
- Clicking an entry opens the sidebar, outlines its related entries and dims the others. Nothing is dimmed if it has no relations. There are no connector lines.
- The persons / times / events filter applies. Hidden entries still count for the order, so nothing moves sideways.
- The page is static, like the Timeline. Saving or deleting an entry refreshes both. (Changed on 2026-12-28; before, changed content appeared with the next build.)
- Phones get the same view with horizontal scrolling. Names stay visible while scrolling.

### Sidebar

The sidebar lists temporal relations in both directions, clickable like family members. On the target, the direction is reversed: "before" becomes "after" and vice versa.

### Existing Timeline

A time with an unknown end is hidden there, as persons with an unknown end are today. Ongoing entries keep running to the end.

## Out of scope

- Search and Algolia, which will be replaced separately. The only change is that the existing hook must accept an event without a year.
- Persons' family links as a source of order.
- An overview of all undated entries without relations.

## Tasks

### 0. Protect the live database

- [x] Make sure a preview build cannot migrate the live database. `vercel.json` runs `payload migrate` in every build. According to the maintainer (2026-12-27), Neon creates a separate database branch per preview, so nothing has to change. ✅ 2026-12-27

### 1. Schema and migration

- [x] Add a shared field factory for `temporalRelations`, used by all three collections. `filterOptions` excludes the entry itself. Collapsed rows read "after: Fall of Samaria" (client `RowLabel` that loads the target's name). ✅ 2026-12-27
- [x] Make `time.startYear` and `event.year` optional. Add `ongoing` to Time and Person, remove `stillActive`. Correct the `endYear` description in `configTime.ts`. ✅ 2026-12-27
- [x] Generate the migration and edit it so that the live version keeps working until the new one is live ✅ 2026-12-27:
  - answer the rename prompt for `still_active` with "create", not "rename"
  - copy the values: `UPDATE "person" SET "ongoing" = "still_active";`
  - set existing open-ended times: `UPDATE "time" SET "ongoing" = true WHERE "end_year" IS NULL;`
  - remove the generated `DROP COLUMN "still_active"`, and the matching `ADD COLUMN` from `down`
- [x] Prepare the local database before starting the dev server with the new config, because dev push would otherwise ask about the rename and can lose the values: stop the dev server, rename the column, add `time.ongoing` and run the update by hand. Do not run `pnpm migrate` locally. ✅ 2026-12-27
- [x] Run `pnpm generate:payload-types` and `pnpm generate:importmap`. ✅ 2026-12-27

### 2. Missing years in existing code

- [x] Replace truthiness checks on years with null checks: `calcTimes.ts`, `formatTimelineData.ts` (its cast hides type errors), `updateEventProps.ts`, `ContentPerson.tsx`, `ContentTime.tsx`. ✅ 2026-12-27
- [x] `ContentEvent.tsx`: show "unknown" without a year. `ContentTime.tsx`: show "ongoing" only if set, otherwise "unknown". ✅ 2026-12-27
- [x] Rename `stillActive` in `fetchTimelineData.ts`, `updateTimeProps.ts`, `formatData.ts` and `src/@types`. Select `ongoing` for times in `fetchTimelineData.ts`, or ongoing times vanish from the Timeline. ✅ 2026-12-27
- [x] `hooks/algolia.ts`: allow an event without a year. ✅ 2026-12-27
- [x] `scripts/import-from-contentful.ts`: import missing years as empty instead of 0, and set `ongoing`. ✅ 2026-12-27

### 3. Order logic

- [x] Pure functions without Payload or React: find contradictions, find entries connected to a dated one, compute positions, assign rows. Validation and dashboard use the same contradiction check. The page skips impossible relations with an equivalent one in `yearOrder.ts`. ✅ 2026-12-27
- [x] Check for circles on starts and ends, not on whole entries. Every entry, events included, has its own start and end. "X ≤ Y" means X is not later than Y ✅ 2026-12-27:
  - every entry: start ≤ end
  - after: end of the target ≤ start of the entry
  - before: end of the entry ≤ start of the target
  - while: start of each ≤ end of the other
  - Only when years are compared, the start and end of an event count as one.
- [x] Apply the order in this priority: first exact years and ranges that do not overlap, then relations, then the middle of overlapping ranges. The last one gives way to a relation. ✅ 2026-12-27
- [x] Treat the event year 2020 as the current year everywhere, as `formatEvent` does ("Today"). ✅ 2026-12-27
- [x] Unit tests: each relation type, chains, circles, shared years, approximate years, ongoing targets, only one known year, unconnected entries, no position change when filtering. These cases must be allowed ✅ 2026-12-27:
  - A while C, B while C, A after B, with C as a long period and with C as an event
  - two entries in the same year, one after the other
  - Y ends 990, X starts \~980 (range 960 to 1000), X after Y; X is then placed right of Y

### 4. Validation and deletion

- [x] Shared collection `beforeChange` hook that throws a `ValidationError` on the changed field. It must accept half-filled rows, since it runs before the required checks. Load the entries with `payload.db.find({ req })`. ✅ 2026-12-27
- [x] Take `pg_advisory_xact_lock` at the start of the hook, so two simultaneous saves cannot create a contradiction together. ✅ 2026-12-27
- [x] `beforeDelete` hook that removes relations pointing to the entry with `payload.db.updateOne`, in the same transaction and without triggering other hooks. ✅ 2026-12-27
- [x] Set `disableBulkEdit` and `disableBulkDelete`. ✅ 2026-12-27
- [x] Integration tests against a throwaway Postgres database, never the live or the local one (`pnpm test:db`): blocked save, blocked year change, allowed save next to an old contradiction, deletion, two saves at the same time. ✅ 2026-12-27

### 5. Dashboard panel

- [x] Replace the content of `BeforeDashboard` with the panel described above. ✅ 2026-12-27

### 6. Sequence page

- [x] Data fetch with the fields the view needs. Select the subfields explicitly (`temporalRelations: { relation: true, target: true }`), otherwise `target` is missing. ✅ 2026-12-27
- [x] Page, header switch, view, sidebar relations, and texts in `en.json` and `de.json`. Write the view new instead of copying the prototype. ✅ 2026-12-27
- [x] Accessibility: keyboard use, visible focus, readable contrast of dimmed entries, axe check like on the home page. ✅ 2026-12-27
- [x] Check in the browser: desktop and phone, light and dark, English and German, with temporary undated entries that are deleted afterwards. ✅ 2026-12-27

### 7. Release

- [x] Update `readme.md` (architecture) and `docs/database-setup.md` (preview databases). ✅ 2026-12-27
- [x] The `test` workflow uses its own database: a Postgres service that gets the migrations and a few sample entries before the build. It no longer reads the GitHub secret `POSTGRES_URL`. It also runs `test:db`, in a second database. ✅ 2026-12-28
- [x] The migration runs as part of the production deployment only, not by hand. (Released with pull request #1527. Both Sequence pages load on the live site, and its API returns entries marked as ongoing.) ✅ 2026-12-28
- [ ] After the release, in a separate deployment: a hand-written migration that drops `person.still_active`.

## References

- Prototype: local branch `prototype/sequence-view`, page `/en/prototype-sequence`, variant D. Not meant to be merged. It is the reference for the look, not for the position logic: its `layout.ts` merges equal years and lets approximate years win over relations, both against this spec.
- The Payload statements in tasks 1, 4 and 6 were checked against the installed version 3.94.2 in a throwaway database on 2026-12-27. `filterOptions` and `RowLabel` were checked in the admin the same day. Keeping `still_active` in the database was tested on 2026-12-27: the version on `main` reads, writes and deletes without errors on a migrated copy.
