// Evaluation script. Run: node eval/evaluate.js
const fs = require('fs');
const S = require('../app/scoring.js');
const data = JSON.parse(fs.readFileSync(__dirname + '/../app/data.json', 'utf8'));
const places = data.places;
const f3 = (x) => (x === null ? 'n/a' : x.toFixed(3));
const name = (p) => p.name;

// ---- (a) average-rating ranking vs personalised ranking, 5 SYNTHETIC profiles ----
const SYNTHETIC = [
  { label: 'S1 sweet-tooth dessert lover (cozy, photogenic, mid price)', a: { sweetness: 'high', bitterness: 'none', flavour: 'dessert', ambience: 'cozy-small', price: '3', vibe: 'photogenic', priority: ['sweetness', 'flavour'] } },
  { label: 'S2 matcha purist (specialist, low sweetness, classic, splurge)', a: { quality: 'specialist', sweetness: 'low', bitterness: 'strong', flavour: 'classic', price: '4', priority: ['quality', 'flavour'] } },
  { label: 'S3 budget student in Koramangala (cheap, grab-and-go)', a: { price: '2', area: 'Koramangala', ambience: 'grab-and-go', sweetness: 'med', priority: ['price', 'area'] } },
  { label: 'S4 fruit-forward photogenic hunter (cozy, Indiranagar)', a: { flavour: 'fruit-forward', vibe: 'photogenic', ambience: 'cozy-small', area: 'Indiranagar', sweetness: 'med', priority: ['flavour', 'vibe'] } },
  { label: 'S5 remote worker wanting a quiet central spot (spacious)', a: { vibe: 'quiet-calm', ambience: 'spacious', area: 'Central', quality: 'specialist', price: '4', priority: ['vibe', 'area'] } }
];

const rated = places.filter((p) => p.rating);
const ratingOf = (p) => p.rating.value;
const baseline = rated.slice().sort((a, b) => ratingOf(b) - ratingOf(a) || (b.rating.count || 0) - (a.rating.count || 0));
console.log('=== (a) Public average rating vs personalised rank (SYNTHETIC profiles) ===');
console.log(`Dataset: ${places.length} rankable places; only ${rated.length} have any recorded public rating.`);
console.log('Rating baseline (ties broken by count): ' + baseline.map((p) => `${name(p)} ${p.rating.value}`).join(' > '));
console.log('(ratings come from different platforms with counts 12-2669: not strictly comparable)\n');

const baseTop3 = baseline.slice(0, 3).map((p) => p.id);
const fullRanks = [];
let changedSubsetSum = 0, unrated3Sum = 0, taus = [];
SYNTHETIC.forEach((sp) => {
  const prof = S.quizToProfile(sp.a);
  const full = S.rank(prof, places);
  fullRanks.push(full);
  // restricted to rated subset (apples to apples)
  const sub = full.filter((r) => rated.includes(r.place));
  const tau = S.kendallTau(rated.map(ratingOf), rated.map((p) => sub.find((r) => r.place === p).score));
  const top3sub = sub.slice(0, 3).map((r) => r.place.id);
  const changed = top3sub.filter((id) => !baseTop3.includes(id)).length;
  // full dataset top3
  const top3full = full.slice(0, 3);
  const unrated = top3full.filter((r) => !r.place.rating).length;
  changedSubsetSum += changed; unrated3Sum += unrated; if (tau !== null) taus.push(tau);
  console.log(sp.label);
  console.log(`  rated-subset Kendall tau-b (rating vs personal score): ${f3(tau)}`);
  console.log(`  top-3 within the ${rated.length} rated places: ${top3sub.join(', ')}  -> ${changed}/3 differ from rating top-3 (${baseTop3.join(', ')})`);
  console.log(`  top-3 over all ${places.length} places: ${top3full.map((r) => `${r.place.name} (${r.score.toFixed(2)})`).join('; ')}`);
  console.log(`  ${unrated}/3 of these have no public rating, so a rating-sorted list could never show them\n`);
});
console.log(`Summary: mean tau = ${f3(taus.reduce((a, b) => a + b, 0) / taus.length)}; top-3 changes (rated subset) per profile avg = ${(changedSubsetSum / 5).toFixed(1)}/3; avg unrated places in personalised top-3 (all ${places.length}) = ${(unrated3Sum / 5).toFixed(1)}/3`);

// personalisation actually differentiates profiles?
const pairTaus = [];
for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) {
  const sa = places.map((p) => fullRanks[i].find((r) => r.place === p).score);
  const sb = places.map((p) => fullRanks[j].find((r) => r.place === p).score);
  pairTaus.push(S.kendallTau(sa, sb));
}
console.log(`Between-profile agreement (all ${places.length} places): mean pairwise tau = ${f3(pairTaus.reduce((a, b) => a + b, 0) / pairTaus.length)} (min ${f3(Math.min(...pairTaus))}, max ${f3(Math.max(...pairTaus))})`);
const tops = new Set(fullRanks.map((r) => r[0].place.id));
console.log(`Distinct #1 places across the 5 profiles: ${tops.size}/5\n`);

// ---- (b) leave-one-out on Vrinda's own labels ----
console.log("=== (b) Leave-one-out on Vrinda's 4 labels (n=4: tiny, illustrative only) ===");
const all = places.concat(data.labelled_only);
const labelled = Object.keys(data.her_labels).map((id) => ({ p: all.find((x) => x.id === id), y: data.her_labels[id] === 'loved' ? 1 : -1, lab: data.her_labels[id] }));
labelled.forEach((x) => { x.v = S.vectorize(x.p); });
const meanSim = (v, group) => {
  const s = group.map((g) => S.placeSimilarity(v, g.v)).filter((x) => x !== null);
  return s.length ? s.reduce((a, b) => a + b, 0) / s.length : null;
};
let correct = 0, ties = 0;
labelled.forEach((h) => {
  const train = labelled.filter((x) => x !== h);
  const liked = train.filter((x) => x.y > 0), disliked = train.filter((x) => x.y < 0);
  const sl = meanSim(h.v, liked), sd = meanSim(h.v, disliked);
  const L = sl === null ? 0.5 : sl, D = sd === null ? 0.5 : sd; // no overlapping features -> neutral
  const diff = L - D;
  const pred = diff > 1e-9 ? 'loved' : diff < -1e-9 ? 'not loved' : 'tie';
  const truth = h.y > 0 ? 'loved' : 'not loved';
  const ok = pred === truth;
  if (ok) correct++; if (pred === 'tie') ties++;
  const nf = Object.values(h.v).filter((x) => x !== null).length;
  console.log(`  hold out ${h.p.name} (her: ${h.lab}; ${nf}/8 features known): sim-to-liked=${sl === null ? 'no overlap' : f3(sl)} sim-to-disliked=${sd === null ? 'no overlap' : f3(sd)} -> predicts ${pred} ${ok ? 'CORRECT' : 'WRONG'}`);
});
console.log(`Result: ${correct}/4 correct (${ties} tie(s) counted wrong). Only Midori and Turtle have rich feature vectors; Third Wave has 1 coded feature and Day Month Year has 1.`);
