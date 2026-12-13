# Codebook (hand-coding rules)

Every coded value in `app/data.json` is `[value, evidence, source keys]`. Unknown = `null` (never guessed). Coder: one person (the assistant), single pass, no second coder, so no inter-rater reliability. Quotes are excerpts as returned by a page-reading tool and may be paraphrased; check against the source before quoting publicly.

| Feature | Values (numeric encoding) | Rule |
|---|---|---|
| matcha_quality_perception | specialist (1), mixed (0.5), side (0) | specialist = matcha-led venue AND the source names a ceremonial/specialty/single-cultivar/named-origin claim. side = coffee, dessert, restaurant or chain first, matcha one item (source says so). mixed = matcha-led or origin-claim but not both. This is marketing perception, not tested quality. |
| sweetness | low (0), med (0.5), high (1) | MENU-INFERRED (crude): among the drinks named in the sources, f = share that are dessert-style. Dessert-style tokens: chocolate, caramel, biscoff, vanilla, honey, ube, tiramisu/-misu, float, shake, adzuki, brown sugar, banana bread, hazelnut, maple, cream, ice cream. low: f=0; med: 0<f<=0.5; high: f>0.5. Needs >=2 named drinks, else unknown. Not a tasting; review remarks can contradict it and are quoted where they do. |
| bitterness | none (0), slight (0.33), noticeable (0.67), strong (1) | Only from an explicit review statement about bitterness. Otherwise unknown. |
| flavour_style | classic / fruit-forward / dessert / mixed | Classify each named drink: classic (plain latte, whisk, hojicha, ceremonial, dirty/espresso), fruit-forward (fruit, citrus, floral, coconut), dessert (token list above). Style = the largest class; a tie = `mixed` (similarity 0.5 to any choice). |
| price_band | 1: <Rs250; 2: Rs250-349; 3: Rs350-449; 4: >=Rs450 per person | pp = cost-for-two / 2 (guides give cost for two). When sources disagree, take the mean of the stated figures. For Midori, the Google listing's Rs200-400 pp midpoint. |
| seating_ambience | cozy-small / spacious / grab-and-go | cozy-small: text says cosy, small, cute, snug, micro, nook. spacious: text says larger/spacious space. grab-and-go: takeaway/no seating/kiosk. Conflicts: majority of quotes wins and the conflict is noted. No text = unknown. |
| aesthetics | set of: photogenic, quiet-calm, lively-quirky | photogenic: cute, cutest, pink, aesthetic, pebbled. quiet-calm: calm, quiet, unhurried, journaling, work/reading/laptop, tea ceremony. lively-quirky: events, workshops, flea markets, live music, offbeat, crowded, cult following. A label is assigned if at least one quote supports it, so places can have several. |
| area / area_group | Indiranagar, Koramangala, Central (Ashok Nagar, Church St, Vasanth Nagar, Victoria Layout, St Marks Rd, Domlur), South (JP Nagar, Jayanagar), South-East (HSR, Bellandur, Sarjapur), East (Whitefield), North-East (HRBR, Kalyan Nagar) | From the listing/guide address. If guides disagree and no majority (Kind Roastery, Fresh Pressery), or a brand has outlets in several groups (Kathe, SOCIAL) = unknown. Sakura: LBB and Curly Tales say Victoria Layout, Esquire says Indiranagar; majority used. |
| rating | value, count, platform, date | Only what a page states. Date = date read when the source gives none. Not comparable across platforms. |

## Review text status
Five places have user review text: Midori (Reddit + Google, her own screenshots), Turtle (6 District reviews + Reddit via screenshots), ChayaChyll (3 Swiggy review quotes), Lavonne (1 Google quote via PlateLicker) and AEK (1 lukewarm quote via PlateLicker). The other 23 are coded from editorial guides, press releases or listing copy only (can be promotional). Public Reddit threads (r/MatchaIndia, r/indiranagar, r/bangalorefoodies) were later read for person-level ratings only (see `DATA.md`); they were not used to re-code place features. Google Maps was not scraped. Ratings are only what a page states, with its platform.

## Not rankable
Third Wave Coffee (matcha) and Day Month Year (ube matcha) are kept only as labelled examples from her own notes (1 coded feature each).

## Skipped (not added)
Dropped for lack of verifiable support, 2026-11-29: Azuki Travel Bistro (no readable detail); Subko, Matcha Mori, Copper + Cloves, Nerlu, Infinitea, Mocha and Matcha, Kafe Flamora (appear only on an aggregator or brand blog, not independently verified); Co.Ma (Jayanagar) and Moo Cha Kura (Koramangala) (Zomato/District listing seen in search results but the page could not be read to confirm a matcha menu); KICO (matcha confirmed, no address found); The Coco Club (no matcha item confirmed); HumbleBean, 154 Breakfast Club, ee Kavii Kafe (named in one guide, no menu evidence); Blue Tokai, Third Wave outlets (chains; not coded beyond her label).
