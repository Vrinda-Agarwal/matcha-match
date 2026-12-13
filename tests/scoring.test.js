const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const S = require('../app/scoring.js');
const data = JSON.parse(fs.readFileSync(__dirname + '/../app/data.json', 'utf8'));
const places = data.places;
const byId = (id) => places.find((p) => p.id === id);

test('vectorize normalises ordinal, keeps categorical, null for unknown', () => {
  const v = S.vectorize(byId('turtle'));
  assert.strictEqual(v.quality, 1);
  assert.strictEqual(v.sweetness, 1);
  assert.ok(Math.abs(v.bitterness - 1 / 3) < 1e-9);
  assert.strictEqual(v.flavour, 'dessert');
  assert.strictEqual(S.vectorize(byId('sakura')).bitterness, null);
});

test('featureSim rules', () => {
  assert.strictEqual(S.featureSim('sweetness', 0, 1), 0);
  assert.strictEqual(S.featureSim('sweetness', 0.5, 0.5), 1);
  assert.strictEqual(S.featureSim('flavour', 'classic', 'classic'), 1);
  assert.strictEqual(S.featureSim('flavour', 'classic', 'dessert'), 0);
  assert.strictEqual(S.featureSim('flavour', 'classic', 'mixed'), 0.5);
  assert.strictEqual(S.featureSim('price', 2, 1), 1); // cheaper than budget fine
  assert.strictEqual(S.featureSim('price', 2, 4), 1 - 2 / 3);
  assert.strictEqual(S.featureSim('vibe', 'photogenic', ['photogenic', 'quiet-calm']), 1);
  assert.strictEqual(S.featureSim('vibe', 'quiet-calm', ['photogenic']), 0);
  assert.strictEqual(S.featureSim('area', 'Koramangala', null), null);
});

test('quizToProfile: any -> weight 0, priority -> weight 2', () => {
  const p = S.quizToProfile({ sweetness: 'high', flavour: 'any', price: '2', priority: ['sweetness'] });
  assert.strictEqual(p.weights.sweetness, 2);
  assert.strictEqual(p.weights.flavour, 0);
  assert.strictEqual(p.weights.price, 1);
  assert.strictEqual(p.targets.price, 2);
});

test('score is in [0,1]; perfect match = 1; unknown is neutral 0.5', () => {
  const p = S.quizToProfile({ flavour: 'dessert' });
  assert.strictEqual(S.score(p, byId('turtle')).score, 1);
  assert.strictEqual(S.score(p, byId('kame')).score, 0);
  const q = S.quizToProfile({ bitterness: 'none' });
  assert.strictEqual(S.score(q, byId('sakura')).score, 0.5); // unknown
  assert.strictEqual(S.score(q, byId('midori')).score, 1);
});

test('rank orders by score and different profiles give different top places', () => {
  const sweet = S.rank(S.quizToProfile({ sweetness: 'high', flavour: 'dessert' }), places);
  const purist = S.rank(S.quizToProfile({ sweetness: 'low', flavour: 'classic', quality: 'specialist' }), places);
  for (let i = 1; i < sweet.length; i++) assert.ok(sweet[i - 1].score >= sweet[i].score);
  assert.notStrictEqual(sweet[0].place.id, purist[0].place.id);
});

test('area filter ranks matching area above others (all else equal)', () => {
  const r = S.rank(S.quizToProfile({ area: 'Koramangala' }), places);
  assert.ok(['mai', 'caffeinebaar'].includes(r[0].place.id));
});

test('explain buckets parts', () => {
  const r = S.score(S.quizToProfile({ flavour: 'dessert', sweetness: 'low', bitterness: 'none' }), byId('turtle'));
  const e = S.explain(r.parts);
  assert.deepStrictEqual(e.matches.map((x) => x.feature), ['flavour']);
  assert.deepStrictEqual(e.misses.map((x) => x.feature), ['sweetness']);
  assert.strictEqual(e.partial.length + e.unknown.length, 1);
});

test('kendallTau known values', () => {
  assert.strictEqual(S.kendallTau([1, 2, 3], [1, 2, 3]), 1);
  assert.strictEqual(S.kendallTau([1, 2, 3], [3, 2, 1]), -1);
  assert.strictEqual(S.kendallTau([1, 2, 3, 4], [1, 3, 2, 4]), (5 - 1) / 6);
  assert.strictEqual(S.kendallTau([1, 1, 1], [1, 2, 3]), null);
});

test('applyFeedback: thumbs up raises weight of matching feature, down lowers; bounded', () => {
  const place = byId('turtle');
  const p = S.quizToProfile({ flavour: 'dessert', sweetness: 'low' }); // flavour matches (1), sweetness misses (0)
  const up = S.applyFeedback(p, place, 'up');
  assert.ok(up.weights.flavour > p.weights.flavour);
  assert.ok(up.weights.sweetness < p.weights.sweetness);
  const down = S.applyFeedback(p, place, 'down');
  assert.ok(down.weights.flavour < p.weights.flavour);
  assert.ok(down.weights.sweetness > p.weights.sweetness);
  let q = p; for (let i = 0; i < 50; i++) q = S.applyFeedback(q, place, 'up', 1);
  assert.ok(q.weights.flavour <= 3 && q.weights.sweetness >= 0.25);
  assert.strictEqual(p.weights.flavour, 1); // input not mutated
});

test('data integrity: every coded value has evidence and a known source key', () => {
  const keys = Object.keys(data.sources);
  [...places, ...data.labelled_only].forEach((p) => {
    Object.entries(p.features).forEach(([k, e]) => {
      if (e === null) return;
      assert.ok(e.length === 3 && e[1] && e[2], p.id + '.' + k + ' missing evidence/source');
      e[2].split('+').forEach((s) => assert.ok(keys.includes(s), p.id + '.' + k + ' bad source ' + s));
    });
  });
  assert.ok(places.length >= 12);
});
