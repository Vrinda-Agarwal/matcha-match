# UX review: Matcha match, Bangalore (beta)

Reviewed 2026-11-29. This audits the site as it was **before** the redesign, then records what was done about each finding.

The audit and the baseline measurements were taken on the 15-place version. While the redesign was being built, the data was expanded to 28 places and the site relabelled "beta"; the redesign was merged on top of that version and retested. Counts in the findings table (15 places, #1 to #15) refer to the audited version.

## How it was checked
- Headless Chromium (offline container), 390x844 and 1280x800. Screenshots in `screens-before/`.
- A DOM script measured text contrast, control sizes, horizontal overflow, text size, live regions and the position of the results.
- Interaction probes: choosing a third priority, pressing thumbs up from the keyboard.
- Code reading of `index.html`, `app.js`, `style.css`, `scoring.js`, `data.json`.
- Checklist: the ten priority categories of the `ui-ux-pro-max` skill. Its `--design-system` output (orange "Aurora" storytelling page, then purple "Claymorphism") did not fit a small evidence-first tool, so those palettes and styles were rejected. Used from it: the UX guidelines (colour not the only cue, one contextual live status, focus not obscured, loading/error states, reduced motion, 8px target spacing, visible focus) and the "organic / calm" style direction (earth greens, soft rounded surfaces).

## Baseline measurements
| Check | Before |
|---|---|
| Lowest text contrast found | 5.46:1 (passes) |
| Horizontal scroll at 390px | none |
| Distance from page top to the ranking, mobile | 1975px (about 2.3 screens) |
| Page height, mobile, unanswered | 7247px |
| Controls under 44px | all 41 answer chips (40px), reset (42px), 15 "Evidence" toggles (28px), 30 thumb buttons (46x40) |
| Live regions | 0 |
| Console / page errors | none |

## Findings
Severity: **High** blocks or misleads a user, **Medium** adds real friction, **Low** is polish.

| # | Category | Severity | Finding | Fix |
|---|---|---|---|---|
| 1 | Accessibility | High | Pressing a thumb button rebuilds the whole list; keyboard focus drops to `<body>`. | Cards are kept and reordered; focus returns to the same button and the card stays at the same place on screen. |
| 2 | Accessibility | High | No live region: ranking changes, loading and errors are silent to screen readers. | One polite status that summarises each update; an alert for load errors. |
| 3 | Forms and feedback | High | A third "matters most" choice silently unticks itself. | Counter ("2 of 2 chosen"), the other options marked unavailable, and a plain explanation if one is pressed. |
| 4 | Data display | High | With nothing answered, places are numbered #1 to #15 under "Your ranking" although they are only in file order. | Separate "not ranked yet" state: no rank numbers or scores. |
| 5 | Navigation / layout | High | On mobile the ranking is 1975px down, changes are invisible while answering, and there is no way to jump there or back. | Bottom bar showing the current top place and a jump button; a button back to the questions. |
| 6 | Data display | High | A place where nothing asked about is recorded still shows "50% match" like a measured score. | Card says how many asked-about points are recorded, and that 50% is a neutral placeholder when none are. |
| 7 | Data display | Medium | Rank movement is not shown after an answer or a nudge. | "Up 3" / "Down 2" markers with arrows, plus a short position animation. |
| 8 | Data display | Medium | The why list is plain sentences with thin coloured left borders; match/near/miss/unknown are hard to scan and evidence is in a separate undifferentiated block. | Grouped rows with a distinct icon shape and word per state; detail view puts each value next to its quote and sources. |
| 9 | Data display | Medium | Raw field names and codes (`matcha_quality_perception`, `price band = 2`, `[TRIB]`). | Readable labels, price ranges from the codebook, named source links. |
| 10 | Data display | Medium | Rating notes in the data (proprietary algorithm, whole-cafe rating, changed count) are never shown. | Shown under the rating. |
| 11 | Data display | Medium | Equal scores are ordered by an unstated rule, so "#1" can be an arbitrary pick among ties. | Ties are marked, and the page says the order among them is not a preference. |
| 12 | Forms and feedback | Medium | "Matters most" on a question left at "Don't mind" does nothing, with no warning. | Inline note naming it. |
| 13 | Forms and feedback | Medium | Thumbs give no feedback; changing any answer silently discards the nudges. | Message saying what moved (or that nothing did), a "Clear nudges" button, and a message when an answer change clears them. |
| 14 | Forms and feedback | Medium | No loading state. A failed load shows a raw parser or fetch message, HTTP errors are not checked, no retry. No no-JavaScript message. | Placeholder cards, plain-language error with retry, `noscript` notice. |
| 15 | Forms and feedback | Medium | An answer no place can satisfy (grab-and-go) or that is mostly unrecorded (bitterness) gives no explanation. | Data-derived notes above the ranking. |
| 16 | Touch | Medium | Answer chips, reset, evidence toggles and thumb buttons are under 44px. | All controls at least 44px tall with 8px gaps. |
| 17 | Accessibility | Medium | Focus ring `#8fb98a` and chip borders `#d9d5c4` are faint against the cream background (below 3:1, by eye and calculation). | Dark 3px focus ring; control borders at 3:1 or better. |
| 18 | Accessibility | Medium | Selected chips differ by fill only; single-choice and multi-choice groups look identical. | Radio dot or checkbox tick drawn in each chip. |
| 19 | Layout | Medium | At 1280px a single 760px column: the ranking is never beside the questions. | Two columns on wide screens with the quiz in a side panel. |
| 20 | Style | Low | Emoji used as thumb icons. | Original inline SVG icons with visible text. |
| 21 | Style | Low | Generic appearance, little identity or hierarchy. | Matcha palette, whisk-and-bowl SVG artwork, self-hosted Young Serif headings. |
| 22 | Typography | Low | Long evidence text in small type; status label 11px. | Larger label, 14px minimum for secondary text, short measure. |
| 23 | Accessibility | Low | No skip link; external links open new tabs without saying so. | Skip link; "opens in a new tab" for assistive tech and a small icon. |
| 24 | Navigation | Low | Answers are not in the URL and are lost on reload. | **Not changed** (new behaviour, not requested). |
| 25 | Performance | none | Small static files, no external requests. | Kept; one font file added (about 105 KB). |
| 26 | Animation | Low | Almost no motion to explain change. | Brief transform/opacity motion only, all off under reduced motion. |

## Data and scoring observations (reported, nothing changed)
`data.json` and `scoring.js` are untouched, so documented evaluation results still hold. These are for the owner to decide on.

1. **"Fine as a side item" is scored as a preference for side-item places.** Its target is 0, so a specialist matcha bar scores 0 on it. The words suggest "I don't mind", which already is a separate choice. The redesign adds a hint under the question saying what it actually does.
2. **Unrecorded beats known mismatch.** Unknown counts 0.5, so for "grab-and-go" (no place coded so) places with unrecorded seating rank above places recorded as cosy or spacious. This follows the documented rule; the redesign states it where it happens.
3. **Midori seating may deserve a second look.** `reviews.md` says "Cafe is grab-and-go, limited seating" while `data.json` codes `cozy-small` (it does mention the one-star "no seating" counter-evidence).
4. **A single answered question cannot be reordered by thumbs.** With one active feature the weight cancels out of the score. The new message says the order did not change.
5. **"Near" includes exact half similarity**, for example a flavour tie coded "mixed" against any choice, or sweetness one step away.
6. **Bug in `scoring.js`: the A to Z tie-break is not always applied.** `rank` compares scores with exact `!==`, so two scores that are mathematically equal but differ in the last floating-point digit are ordered by that digit. On the 15-place data, a check over every quiz answer combination with 0 to 2 priorities (2,124,799 profiles) found 58,033 where at least one such pair is out of A to Z order; on the 28-place data, 4,248 of 100,000 randomly sampled profiles had one. Example: cosy-small + quiet-calm (both priority), under Rs250, Central puts Purpose Matcha + Coffee House (0.7222222222222223) above Ela Matcha (0.7222222222222222). Displayed percentages are equal and the new "Tied score" marker treats them as tied. Fixing it (compare with a small tolerance) would change scoring behaviour, so it is left for the owner.
