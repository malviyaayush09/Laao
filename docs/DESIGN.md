# Design: The Bag

A deal is something lying in a suitcase. Every screen is that suitcase: closed, open, or a paper that travels with it.
Chosen by the owner from three from-zero directions (27 Dec 2026). The runner-up, Painted Shutters, is on branch `redesign-shutters`.

**Three surfaces.** Each hands its own ink, quiet, rule and field colours to whatever sits on it, so parts never choose colours.
- *Shell* (wine red): the outside of the bag. The menu, and lists of things not packed yet.
- *Lining* (pink, inside `<Case>`): the open bag. The one trip, request, deal or form this page is about. One per page.
- *Paper* (`paper receipt`, `paper sheet`): sums, customs notes, rules and admin tables. Things you read and check.

**The yellow luggage tag** is the next thing to do. Main buttons are tags, and in your bag every item has a tag saying what happens next.
Home shows only the most urgent one in the bag; the rest is a list.
White tags are for two choices of equal weight. Everything else is an underlined word. Red words end or delete something.

**The strap** shows how far along something is: deal progress, customs allowance, joining, the guide's steps. The buckle sits where you are now.

**Drawings.** `Thing` draws what is being carried, picked from the title by `src/lib/things.ts`. A dashed, faded thing is wanted but not agreed.
`Suitcase` is a trip, and is taller with more spare kilos. No icons, no emoji.

**Type.** Special Gothic for reading, Special Gothic Expanded One for names of things and the one big figure, Anek Devanagari for Hindi.
All self-hosted, SIL Open Font Licence. The two main files are in `src/app/fonts.ts`; files that cover only some letters (rupee, accents, Hindi) must go in `src/app/fonts.css`, because the Cloudflare build breaks `unicode-range` in next/font.
Sizes 14, 16, 17, 21, 27, 46, 96. Sentence case. Numbers are tabular.

**Shape and depth.** The case is very round, tags and paper are cut square, fields are barely rounded. Only things lying in the bag cast a shadow.

**Motion.** 160 to 200 ms, ease-out, only in answer to a touch: a tag tips when pressed and straightens when pointed at. Nothing moves on its own except loading.

**Tokens.** `src/app/tokens.css` is the only file with raw colours. No hex or px anywhere else: `src/lib/design-tokens.test.ts` fails if there is,
and also checks contrast by day and night. `src/lib/theme-color.ts` repeats three colours the browser needs outside CSS.

**Copy.** Name what the person does ("Post trip", then "Trip posted"). No middle dots between facts, no arrows on links.
Write payment text for the side that is reading it. Every empty screen names the next action.

**Check a change.** `REVIEW_BASE=http://localhost:3100 pnpm tsx --env-file=.env.local tests/perf/ui-review.ts keep`, then
`LOOK=home,deals pnpm tsx tests/perf/look.ts 1440,375 [dark] [hi] [full]` photographs those pages. Run `ui-review.ts overflow` at the end: it also removes the test users.
