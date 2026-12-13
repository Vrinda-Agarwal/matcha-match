const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const ML = require('../app/ml.js');
const NEED_RATINGS = !fs.existsSync(__dirname + '/../ratings.csv') && 'ratings.csv is withheld from the public repo (see docs/DATA.md)';
const E = require('../eval/ml_eval.js');
const data = JSON.parse(fs.readFileSync(__dirname + '/../app/data.json', 'utf8'));
const feats = ML.featureTable(data.places);
const ids = new Set(data.places.map((p) => p.id));

test('solve solves a small linear system', () => {
  const x = ML.solve([[2, 1], [1, 3]], [5, 10]);
  assert.ok(Math.abs(x[0] - 1) < 1e-9 && Math.abs(x[1] - 3) < 1e-9);
});

test('spearman: perfect, reversed, ties, too few', () => {
  assert.strictEqual(ML.spearman([1, 2, 3], [10, 20, 30]), 1);
  assert.strictEqual(ML.spearman([1, 2, 3], [3, 2, 1]), -1);
  assert.strictEqual(ML.spearman([1, 1, 1], [1, 2, 3]), null);
  assert.strictEqual(ML.spearman([1, 2], [1, 2]), null);
  assert.deepStrictEqual(ML.ranks([5, 1, 1]), [3, 1.5, 1.5]);
});

test('ratings.csv is well formed, pseudonymous, in range, no duplicates', { skip: NEED_RATINGS }, () => {
  const rows = E.parseCSV(fs.readFileSync(__dirname + '/../ratings.csv', 'utf8'));
  assert.ok(rows.length >= 100);
  const seen = new Set();
  rows.forEach((r) => {
    assert.match(r.user_id, /^u\d{3}$/);
    const x = Number(r.rating); assert.ok(x >= 1 && x <= 5, r.rating);
    assert.ok(r.quote && r.coding_note && r.source_url);
    const k = r.user_id + '|' + r.place_id; assert.ok(!seen.has(k), 'dup ' + k); seen.add(k);
    assert.ok(!/reddit\.com\/(u|user)\//.test(r.quote + r.source_url), 'no handles');
  });
  const o = rows.filter((r) => r.user_id === 'u000').reduce((m, r) => (m[r.place_id] = Number(r.rating), m), {});
  assert.deepStrictEqual(o, { turtle: 5, midori: 5, thirdwave: 1, dmy: 2 });
  rows.forEach((r) => assert.ok(ids.has(r.place_id) || /^ext_|^thirdwave$|^dmy$/.test(r.place_id), 'unknown place ' + r.place_id));
});

test('with no personal data the user model equals the pooled model', { skip: NEED_RATINGS }, () => {
  const all = E.load(), pool = ML.fitPool(all, feats), m = ML.fitUser([], feats, pool);
  assert.strictEqual(ML.predictUser(m, feats, 'turtle'), ML.predictPool(pool, feats, 'turtle') );
});

test('personal weights move toward a user with strong consistent data, and stay near prior when lamW is large', { skip: NEED_RATINGS }, () => {
  const all = E.load(), pool = ML.fitPool(all, feats);
  const rows = [['turtle', 5], ['kind', 5], ['sakura', 1], ['teka', 1], ['kaori', 1], ['latcha', 5]].map(([p, r]) => ({ u: 'x', p, r }));
  const loose = ML.fitUser(rows, feats, pool, { lamW: 0.1 }), tight = ML.fitUser(rows, feats, pool, { lamW: 1e4 });
  const d = (m) => Math.sqrt(m.w.reduce((s, x, i) => s + (x - pool.w0[i]) ** 2, 0));
  assert.ok(d(loose) > d(tight) * 10);
  assert.ok(d(tight) < 0.01);
});

test('predictions are clipped to [1,5]', { skip: NEED_RATINGS }, () => {
  const all = E.load(), pool = ML.fitPool(all, feats);
  const rows = [{ u: 'x', p: 'turtle', r: 5 }, { u: 'x', p: 'sakura', r: 5 }, { u: 'x', p: 'kind', r: 5 }];
  const m = ML.fitUser(rows, feats, pool, { lamW: 0.01, lamB: 0.01 });
  data.places.forEach((p) => { const v = ML.predictUser(m, feats, p.id); assert.ok(v >= 1 && v <= 5); });
});

test('item-item and MF predict in range and are deterministic', { skip: NEED_RATINGS }, () => {
  const all = E.load(), a = ML.fitMF(all), b = ML.fitMF(all);
  assert.strictEqual(ML.predictMF(a, 'u001', 'turtle'), ML.predictMF(b, 'u001', 'turtle'));
  const ii = ML.fitItemItem(all);
  const v = ML.predictItemItem(ii, all.filter((r) => r.u === 'u002'), 'kaori');
  assert.ok(v >= 1 && v <= 5);
});

test('leave-one-rating-out never trains on the held-out row (place mean differs from full mean)', { skip: NEED_RATINGS }, () => {
  const all = E.load(), res = E.loro(all.slice(0, 40));
  assert.ok(res.length > 20);
  const full = ML.fitMean(all.slice(0, 40)), r = res.find((x) => x.nItem > 0);
  assert.notStrictEqual(r.pred.mean, ML.predictMean(full, r.p));
});

test('personalise (browser entry point) ranks all places and reports weight deltas', () => {
  const prior = JSON.parse(fs.readFileSync(__dirname + '/../app/prior.json', 'utf8'));
  const out = ML.personalise(data.places, prior, { turtle: 5, midori: 5, sakura: 1 });
  assert.strictEqual(out.rows.length, data.places.length);
  assert.strictEqual(out.delta.length, ML.DIMS.length);
  assert.strictEqual(out.n, 3);
  assert.ok(out.rows.find((r) => r.place.id === 'turtle').rated);
});
