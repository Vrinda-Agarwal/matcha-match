# Matcha match, Bangalore (beta)

Live (public): https://matcha.wrenhouse.xyz

A small beta that ranks Bangalore matcha places by an individual's stated taste, not a single average rating. Built and evaluated honestly on a tiny hand-coded dataset.

## Method
1. **Quiz -> profile.** 8 questions (sweetness, bitterness, flavour style, seating, vibe, budget, area, matcha seriousness). Each answer is a target value; "Don't mind" = weight 0; answered = weight 1; up to 2 "matters most" features = weight 2.
2. **Place feature vector.** Hand-coded features per `CODEBOOK.md`, each traceable to a quote and source URL in `app/data.json`. Ordinal features are normalised to [0,1].
3. **Score** = sum_f w_f * sim_f / sum_f w_f, over features with w_f > 0. sim_f = 1 - |target - value| for ordinal features; categorical = exact match (1/0; flavour tie label "mixed" = 0.5); vibe = 1 if the place has the chosen label; price = 1 if place band <= budget band else 1 - (diff/3). **Unknown place value contributes a neutral 0.5.** (A weighted Hamming / ordinal-L1 similarity.)
4. **Why panel:** each result lists features that match, nearly match, miss, or are unknown, plus the evidence quote and source links.
5. Optional thumbs up/down nudges weights for the current session only (unit-tested). It is **not** learning; learning from feedback is future work.

## Dataset
28 rankable places, 19 sources (18 public URLs plus the owner's screenshots), plus 2 labelled-only places from her own notes. Public ratings recorded for only 8 places. User review text exists for only 5 places (Midori, Turtle, ChayaChyll, Lavonne, AEK; the last two a single quote each); the other 23 are coded from editorial or listing copy only. Expanded from 15 to 28 on 2026-11-29 from listicles, press, Swiggy/District/EazyDiner/PlateLicker pages and cafe sites; Reddit and Google Maps were not scraped, and the list cannot be guaranteed exhaustive. Skipped places are listed in CODEBOOK.md. No bulk scraping; pages were read individually. Last updated 2026-11-29.

## Interface
- The ranking updates as you answer. Cards show rank movement, tied scores, how many asked-about points are recorded, and match / near / miss / unknown as icon, word and colour.
- On narrow screens a bottom bar shows the current top place and jumps between questions and ranking; on wide screens the questions sit beside the ranking.
- Notes above the ranking say when no place fully matches an answer or a feature is rarely recorded. Loading and load-error (with retry) states are shown.
- The display font is Young Serif (SIL Open Font License, copy in `app/fonts/`). Asset links carry a `?v=` number; raise it on each publish. UI audit and open data/scoring observations: `UX-REVIEW.md`.

## Stack
Plain HTML/CSS/JS, no dependencies, no build. `app/scoring.js` is a pure module (browser and node). Data in `app/data.json`. Tests: `node --test tests/*.test.js` (19 tests). ML: `app/ml.js`, evaluation `node eval/ml_eval.js` (output saved in `eval/ml_results.txt`). Evaluation: `node eval/evaluate.js`. Tested in headless Chromium at 320px, 390px and 1280px with reduced motion on and off, no console errors; not yet tried on a physical phone, in Safari or Firefox, or with a screen reader.

## Test output (real, tests/scoring.test.js; ML tests are in tests/ml.test.js)
```
ok 1 - vectorize normalises ordinal, keeps categorical, null for unknown
ok 2 - featureSim rules
ok 3 - quizToProfile: any -> weight 0, priority -> weight 2
ok 4 - score is in [0,1]; perfect match = 1; unknown is neutral 0.5
ok 5 - rank orders by score and different profiles give different top places
ok 6 - area filter ranks matching area above others (all else equal)
ok 7 - explain buckets parts
ok 8 - kendallTau known values
ok 9 - applyFeedback: thumbs up raises weight of matching feature, down lowers; bounded
ok 10 - data integrity: every coded value has evidence and a known source key
# tests 10
# pass 10
# fail 0
```

## Evaluation output (real, `node eval/evaluate.js`)
```
=== (a) Public average rating vs personalised rank (SYNTHETIC profiles) ===
Dataset: 28 rankable places; only 8 have any recorded public rating.
Rating baseline (ties broken by count): Midori Matcha Bar 4.8 > Kame Matcha 4.8 > AEK Coffee (HSR) 4.8 > ChayaChyll 4.7 > Got Tea 4.6 > Lavonne Cafe (Domlur) 4.3 > Turtle Matcha 4.3 > ARAKU Coffee 4.1
(ratings come from different platforms with counts 12-2669: not strictly comparable)

S1 sweet-tooth dessert lover (cozy, photogenic, mid price)
  rated-subset Kendall tau-b (rating vs personal score): -0.118
  top-3 within the 8 rated places: turtle, gottea, midori  -> 2/3 differ from rating top-3 (midori, kame, aek)
  top-3 over all 28 places: Turtle Matcha (0.96); Got Tea (0.94); Mai Matcha Haus (0.81)
  1/3 of these have no public rating, so a rating-sorted list could never show them

S2 matcha purist (specialist, low sweetness, classic, splurge)
  rated-subset Kendall tau-b (rating vs personal score): 0.045
  top-3 within the 8 rated places: kame, araku, midori  -> 1/3 differ from rating top-3 (midori, kame, aek)
  top-3 over all 28 places: Kame Matcha (0.93); Kaori by Chiran (0.86); TEKA (0.86)
  2/3 of these have no public rating, so a rating-sorted list could never show them

S3 budget student in Koramangala (cheap, grab-and-go)
  rated-subset Kendall tau-b (rating vs personal score): 0.000
  top-3 within the 8 rated places: midori, gottea, aek  -> 1/3 differ from rating top-3 (midori, kame, aek)
  top-3 over all 28 places: The Caffeine Baar (0.75); Mai Matcha Haus (0.72); Kaori by Chiran (0.58)
  3/3 of these have no public rating, so a rating-sorted list could never show them

S4 fruit-forward photogenic hunter (cozy, Indiranagar)
  rated-subset Kendall tau-b (rating vs personal score): -0.122
  top-3 within the 8 rated places: midori, turtle, gottea  -> 2/3 differ from rating top-3 (midori, kame, aek)
  top-3 over all 28 places: Midori Matcha Bar (1.00); Ela Matcha (0.71); Latcha (0.71)
  2/3 of these have no public rating, so a rating-sorted list could never show them

S5 remote worker wanting a quiet central spot (spacious)
  rated-subset Kendall tau-b (rating vs personal score): 0.267
  top-3 within the 8 rated places: kame, chayachyll, lavonne  -> 2/3 differ from rating top-3 (midori, kame, aek)
  top-3 over all 28 places: Kame Matcha (0.93); Purpose Matcha + Coffee House (0.93); Bastian Garden City (0.71)
  2/3 of these have no public rating, so a rating-sorted list could never show them

Summary: mean tau = 0.014; top-3 changes (rated subset) per profile avg = 1.6/3; avg unrated places in personalised top-3 (all 28) = 2.0/3
Between-profile agreement (all 28 places): mean pairwise tau = 0.048 (min -0.259, max 0.391)
Distinct #1 places across the 5 profiles: 4/5

=== (b) Leave-one-out on Vrinda's 4 labels (n=4: tiny, illustrative only) ===
  hold out Midori Matcha Bar (her: loved; 8/8 features known): sim-to-liked=0.729 sim-to-disliked=0.000 -> predicts loved CORRECT
  hold out Turtle Matcha (her: loved; 8/8 features known): sim-to-liked=0.771 sim-to-disliked=0.500 -> predicts loved CORRECT
  hold out Third Wave Coffee (matcha) (her: hated; 1/8 features known): sim-to-liked=0.000 sim-to-disliked=no overlap -> predicts not loved CORRECT
  hold out Day Month Year (ube matcha) (her: disliked; 1/8 features known): sim-to-liked=0.500 sim-to-disliked=no overlap -> predicts tie WRONG
Result: 3/4 correct (1 tie(s) counted wrong). Only Midori and Turtle have rich feature vectors; Third Wave has 1 coded feature and Day Month Year has 1.
```

### How to read the numbers
- **(a)** The five profiles are **synthetic** (invented by the builder, not real users). Only 8 of 28 places have a public rating, so the rating-vs-personal comparison is on an 8-place subset: mean Kendall tau-b was 0.014 (essentially no agreement with rating order), and on average 1.6 of the top-3 differed from the rating top-3. In the full 28-place list, on average 2 of the personalised top-3 had no public rating at all, so a rating-sorted list could not show them. Different profiles get different rankings (4 distinct #1 places of 5; mean pairwise tau 0.05). Caveat: ratings from different platforms and counts (12 to 2669, one with no count) are barely comparable, and several new ratings are for the whole cafe, so "rating rank" is a weak baseline. This shows the method personalises; it does **not** show the personalised picks are better for a real person.
- **(b)** Leave-one-out on the owner's 4 labels: **3/4 correct**. Two of those four places (Third Wave, Day Month Year) have only one coded feature, so that part is nearly uninformative (the Day Month Year case is a tie, counted wrong; the Third Wave "correct" rests on one feature). n=4 is far too small to claim accuracy.
- A profile with "grab-and-go" matches nothing because no place is coded grab-and-go (S3's result is driven by other answers).

## Limitations
- Tiny, hand-coded, single-coder dataset; no inter-rater check. Many fields unknown (bitterness known for 2 places; most new places have only a few coded features).
- Sweetness is inferred from menu item names, not from tasting; it can contradict reviews (e.g. Turtle is coded "high" while a reviewer praises its matcha flavour).
- Most sources are editorial listicles or listing copy and can be promotional; Midori's owner replies to all reviews.
- No validation on real users; learned models did not beat the average (see below); Bangalore only; prices and addresses change.

## Learning from people (beta): ratings, models, results
Data: `ratings.csv`, 129 ratings by 78 pseudonymous users (77 public Reddit users + the owner) over 17 places (14 with features); see `DATA.md` for sources, coding rules, ethics, limits. Only 22 users rate 2+ catalogue places.

Models (plain JS, `app/ml.js`; all predict a 1-5 rating):
1. Baseline: average rating per place.
2. Quiz-weight scorer (existing `scoring.js`), here fed a profile built from the person's *other* liked places (generous; rank metrics only).
3. Pooled feature ridge: 8 features (matcha seriousness, sweetness, price, dessert/fruit/classic flavour, Indiranagar, cozy) with a per-user bias. This is the population prior (`app/prior.json`).
4. Per-user hierarchical ridge: personal weights shrunk toward the pooled weights (lambda=4, fixed in advance; partial pooling).
5. Item-item neighbourhood collaborative filtering and rank-2 matrix factorisation on the bipartite user-place graph (a small analogue of link prediction as in Chang et al., arXiv 2511.02135; this is an analogy, not a replication).

Evaluation: leave-one-rating-out (each of 115 catalogue ratings held out, every model refit), leave-one-user-out for cold start, bootstrap over users (1000 resamples) for 95% intervals. Real output:

| Model (LORO, all evidence, n=115) | RMSE [95% CI] | MAE | Within-user Spearman (13 users) |
|---|---|---|---|
| place mean (baseline) | 1.218 [1.095, 1.350] | 0.986 | 0.34 +/- 0.42 |
| pooled feature ridge | 1.193 [1.058, 1.329] | 0.963 | 0.54 +/- 0.31 |
| per-user hierarchical ridge | 1.218 [1.084, 1.358] | 0.985 | 0.14 +/- 0.36 |
| item-item CF | 1.216 [1.086, 1.343] | 0.995 | 0.25 +/- 0.41 |
| matrix factorisation | 1.305 [1.162, 1.452] | 1.077 | -0.12 +/- 0.35 |
| quiz-style profile (rank only) | n/a | n/a | 0.11 +/- 0.41 |

Findings, honestly: **no personalised model beat the plain place average.** The per-user model equals the baseline on RMSE (difference +0.000, CI [-0.05, 0.05]); MF is worse. The pooled feature model is nominally best (RMSE -0.024 vs baseline, CI [-0.067, 0.019], so not distinguishable from zero). Leave-one-user-out (cold start): place mean 1.218, pooled 1.192. Removing recommendation-only mentions changes numbers (baseline 1.336) but not the conclusion. All differences are within noise at this n; the ranking comparison rests on 13 users and 49 within-user pairs.

"The average hides the person": for 14 users with 3+ ratings, fitted weights move away from the pooled weights (mean distance 0.28 at the shipped shrinkage, 0.89 with weak shrinkage), e.g. one user's sweetness weight is -0.89 vs -0.65 pooled, others lean dessert vs the pooled avoidance. That divergence is shown, **not validated**: it did not improve held-out accuracy and with 3-5 ratings per person it may be noise.

Web app: the "Rate places you've tried" step (beta, client-side only; nothing is sent or stored) fits model 4 in the browser from the person's ratings against `prior.json`, then lists estimated ratings with reasons and the weights that differ from the sample. The quiz remains the cold-start ranking.

## Safe description for an application (beta wording)
> I built a beta that ranks Bangalore matcha cafes from a taste quiz and, optionally, from the ratings a person enters, using a hierarchical ridge model shrunk toward a population prior, and I compared it with an average-rating baseline, matrix factorisation and item-item collaborative filtering.
> The data are 129 ratings by 78 pseudonymous users (public Reddit posts plus my own four) over 17 places, hand-coded by me, so it is small, self-selected and not representative.
> In leave-one-rating-out tests (n=115, RMSE about 1.2 on a 5-point scale) personalised models did not beat the plain average (differences within noise); I report that as a negative result about how little a handful of ratings per person can support.

## What would improve it
Her ratings for more places she has actually visited (add to `her_labels` in `app/data.json` with features), more review text per place, a second coder.
