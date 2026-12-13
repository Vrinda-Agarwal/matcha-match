> **Note for this public repo:** `ratings.csv` (described below) is **not included**. It holds short quotes from third-party public posts and some private notes, so it is withheld. The ML tests that need it are skipped, and `eval/ml_eval.js` needs it to run. The saved output of that evaluation is in `eval/ml_results.txt`. Everything else (the place catalogue in `app/data.json`, the scoring tests, `eval/evaluate.js`) runs as-is.

# DATA.md: person-level ratings (`ratings.csv`)

## What it is
`ratings.csv`: 129 ratings by 78 pseudonymous users (u001-u077 from public Reddit posts, plus u000 = the owner's own four labels) over 17 places. Columns: `user_id, place_id, rating (1-5), source_url, quote, coding_note, evidence_type, date`.
- 14 places are in `app/data.json` (have features); `ext_copperclovess` (Copper + Cloves) is not in the catalogue (the codebook requires evidence we did not have), and `thirdwave` / `dmy` are the owner's labelled-only places. These 3 are used only by the collaborative models, never by feature models.
- 115 ratings (73 users) are on catalogue places. Only 22 users rate 2+ catalogue places, 14 rate 3+, 5 rate 4+. 51 users contribute a single rating.
- evidence_type: 93 sentiment, 10 score, 5 rank, 21 recommendation.
- Rating histogram (1..5): 9, 16, 12, 48, 44. Skewed positive.

## Sources and collection
Public Reddit threads (r/MatchaIndia, r/indiranagar, r/bangalorefoodies, r/BangaloreSocial) found and read through a web-search/fetch tool, 2026-11-29 and 2026-11-30: about 15 targeted searches and a few dozen page reads. No login, no bypassing, no bulk scraping. Only comments visible on public pages were used. `date` is the comment date as shown by the tool; some are approximate (month-level) and were not verified individually.
u000 comes from the owner's own notes (not Reddit): Turtle loved (5), Midori loved (5), Third Wave hated (1), Day Month Year disliked (2).

## Coding rules (one coder, single pass, no second coder, no inter-rater check)
- Explicit score x/10: `clip(x/10 * 5, 1, 5)`. A joke maximum ("110000/10") is coded 5 and flagged.
- Own ranked list of n places: position k maps to `5 - 4(k-1)/(n-1)`.
- Sentiment words: loved 5, liked 4, meh 3, disliked 2, hated 1, with the quote in `quote`. Judgement calls, and a reader may disagree.
- Recommendation-only mention ("try X and Y"): coded liked = 4, `evidence_type = recommendation`. These are the weakest evidence; the evaluation reports results with and without them.
- Someone naming a place among several without ranking them gets 4 for each, flagged "unranked list".
- Only the drink or place verdict is coded; a quote about one drink (e.g. hojicha only) is noted in `coding_note`.
- One rating per user per place. Where one user posted twice about a place, the most explicit statement is kept.

## Ethics
Public posts only. User ids are arbitrary (`u001`...) and the Reddit handle is never stored. `quote` holds short excerpts for attribution; `source_url` points to the thread so readers can check. The same person is not linked across other platforms. Anyone can ask for removal of their rows. The web app never uploads or stores anything.

## Limitations
- Self-selected Reddit users in a few Bangalore matcha subs, heavily Indiranagar-centred, and mostly posting to recommend or complain. Not a sample of Bangalore matcha drinkers.
- Promotional posts and fans of a place cannot be fully ruled out; some accounts may be related to venues.
- Tiny n: most users appear once, so per-person patterns are barely identifiable.
- Ratings are coded from text by one person; sentiment-to-number is an assumption.
- Positive skew; selection (people who dislike a place post less often) and thread context (replying to "best matcha" threads) bias ratings.
- Quotes might be paraphrased by the reading tool.
