![Matcha Match: rank Bangalore matcha by your taste](docs/banner.jpg)

# Matcha Match

**Rank Bangalore's matcha places by your own taste, not one average rating.**

**Live demo: https://matcha.wrenhouse.xyz** (beta)

A star rating blends everyone's taste into one number. Matcha Match asks 8 quick questions (sweetness, bitterness, flavour style, seating, vibe, budget, area, how serious you are about matcha) and re-ranks the places as you answer, showing *why* each place matched, nearly matched, missed, or is unknown.

## How it works

1. **Quiz → profile.** Each answer is a target value. "Don't mind" gets weight 0, an answer gets weight 1, and up to two "matters most" picks get weight 2.
2. **Hand-coded place features.** Every value in [`app/data.json`](app/data.json) is traceable to a quote and a source URL, following the rules in [`docs/CODEBOOK.md`](docs/CODEBOOK.md).
3. **Score** = weighted ordinal/categorical similarity between profile and place. Unknown values count as a neutral 0.5 instead of being guessed.
4. **Explanation panel** lists the matching, near, missed and unknown features with their evidence.
5. Thumbs up/down nudges weights for the current session only. This is not learning; it's explicitly marked as future work.

Full method, evaluation output and caveats: [`docs/METHOD.md`](docs/METHOD.md). UI audit: [`docs/UX-REVIEW.md`](docs/UX-REVIEW.md).

## Honest limitations

- **Small data:** 28 rankable places from 19 sources. Public ratings exist for only 8 of them, and only 5 have user review text; the rest are coded from editorial or listing copy.
- **Not exhaustive:** Reddit and Google Maps were not scraped, so the list can't be guaranteed complete.
- **Synthetic evaluation:** the comparison against rating-sorted lists uses synthetic taste profiles, not a user study.
- **Beta:** not yet tested on a physical phone, in Safari/Firefox, or with a screen reader.

## Run it locally

No dependencies, no build step.

```bash
cd app && python3 -m http.server 8000   # then open http://localhost:8000
```

## Tests and evaluation

Requires Node 18+.

```bash
node --test tests/*.test.js   # scoring + ML tests
node eval/evaluate.js         # personalised rank vs. public-rating baseline
```

`ratings.csv`, the pseudonymised person-level ratings used by the experimental ML models, is **not included** in this repo (it contains quotes from third-party posts). Tests that need it are skipped, and `eval/ml_eval.js` can't run without it; its saved output is in [`eval/ml_results.txt`](eval/ml_results.txt). See [`docs/DATA.md`](docs/DATA.md).

## Layout

```
app/      the static site (HTML/CSS/vanilla JS, data.json, scoring.js, ml.js)
tests/    node:test suites
eval/     evaluation scripts and saved results
docs/     method, codebook, data notes, UX review
places.csv  flat export of the place catalogue
```

## License

Code: [MIT](LICENSE). Young Serif font: SIL Open Font License (`app/fonts/`). Place facts and quotes remain the property of their original sources and are linked from `app/data.json`.
