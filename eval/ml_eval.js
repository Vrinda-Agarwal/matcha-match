// Run: node eval/ml_eval.js   (writes app/prior.json, prints results; see README)
const fs = require('fs');
const S = require('../app/scoring.js');
const ML = require('../app/ml.js');
const data = JSON.parse(fs.readFileSync(__dirname + '/../app/data.json', 'utf8'));
const places = data.places, feats = ML.featureTable(places), pById = {};
places.forEach((p) => (pById[p.id] = p));

function parseCSV(t) {
  const rows = []; let cur = [], f = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"' && t[i + 1] === '"') { f += '"'; i++; } else if (c === '"') q = false; else f += c; }
    else if (c === '"') q = true; else if (c === ',') { cur.push(f); f = ''; }
    else if (c === '\n') { cur.push(f); rows.push(cur); cur = []; f = ''; } else if (c !== '\r') f += c;
  }
  if (f || cur.length) { cur.push(f); rows.push(cur); }
  const h = rows.shift();
  return rows.filter((r) => r.length === h.length).map((r) => Object.fromEntries(h.map((k, i) => [k, r[i]])));
}
function load(opts) {
  opts = opts || {};
  return parseCSV(fs.readFileSync(__dirname + '/../ratings.csv', 'utf8'))
    .filter((r) => !(opts.noRec && r.evidence_type === 'recommendation'))
    .map((r) => ({ u: r.user_id, p: r.place_id, r: Number(r.rating), type: r.evidence_type }));
}
const f3 = (x) => (x === null || x === undefined ? 'n/a' : x.toFixed(3));

// quiz-style profile derived from the user's OTHER liked places (generous: uses information the quiz would not have)
function quizProfilePred(userRows, p) {
  const liked = userRows.filter((r) => r.r >= 4 && pById[r.p] && r.p !== p);
  if (!liked.length) return null;
  const vecs = liked.map((r) => S.vectorize(pById[r.p])), targets = {}, weights = {};
  S.FEATURES.forEach((f) => {
    const vals = vecs.map((v) => v[f]).filter((x) => x !== null);
    weights[f] = vals.length ? 1 : 0;
    if (!vals.length) { targets[f] = null; return; }
    if (['quality', 'sweetness', 'bitterness', 'price'].includes(f)) targets[f] = vals.reduce((a, b) => a + b, 0) / vals.length;
    else {
      const toks = [].concat(...vals.map((x) => (Array.isArray(x) ? x : [x]))), c = {};
      toks.forEach((t) => (c[t] = (c[t] || 0) + 1));
      targets[f] = Object.keys(c).sort((a, b) => c[b] - c[a])[0];
    }
  });
  return S.score({ targets, weights }, pById[p]).score;
}

function mulberry(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function loro(all, opt) {
  const out = [];
  all.forEach((h, idx) => {
    if (!feats[h.p]) return; // held-out targets: catalogue places only (so every model is on the same rows)
    const train = all.filter((_, j) => j !== idx), uRows = train.filter((r) => r.u === h.u);
    const mean = ML.fitMean(train), pool = ML.fitPool(train, feats, opt), um = ML.fitUser(uRows, feats, pool, opt);
    const ii = ML.fitItemItem(train, opt), mf = ML.fitMF(train, opt);
    const uMean = uRows.length ? uRows.reduce((s, r) => s + r.r, 0) / uRows.length : mean.g;
    out.push({ u: h.u, p: h.p, y: h.r, nTrainU: uRows.length, nItem: mean.n[h.p] || 0,
      pred: { mean: ML.predictMean(mean, h.p), usermean: uMean, pooled: ML.predictPool(pool, feats, h.p), user: ML.predictUser(um, feats, h.p),
        itemitem: ML.predictItemItem(ii, uRows, h.p), mf: ML.predictMF(mf, h.u, h.p) },
      quiz: quizProfilePred(uRows, h.p) });
  });
  return out;
}
const MODELS = ['mean', 'usermean', 'pooled', 'user', 'itemitem', 'mf'];
const NAME = { mean: 'baseline: place mean', usermean: 'user mean (ignores place)', pooled: 'pooled feature ridge (no personal weights)',
  user: 'per-user hierarchical ridge', itemitem: 'item-item neighbourhood CF', mf: 'matrix factorisation k=2' };

function summarize(res, label, rng) {
  const users = [...new Set(res.map((r) => r.u))];
  const byU = {}; res.forEach((r) => (byU[r.u] = byU[r.u] || []).push(r));
  const stat = (rows, m) => { const e = rows.map((r) => r.pred[m] - r.y); return { rmse: ML.rmse(e), mae: ML.mae(e) }; };
  console.log(`\n--- ${label}: ${res.length} held-out ratings, ${users.length} users ---`);
  const B = 1000, boot = {}, bootD = {};
  MODELS.forEach((m) => { boot[m] = []; bootD[m] = []; });
  for (let b = 0; b < B; b++) {
    const rows = []; for (let i = 0; i < users.length; i++) rows.push(...byU[users[Math.floor(rng() * users.length)]]);
    const base = stat(rows, 'mean').rmse;
    MODELS.forEach((m) => { const s = stat(rows, m).rmse; boot[m].push(s); bootD[m].push(s - base); });
  }
  const ci = (a) => { a = a.slice().sort((x, y) => x - y); return [a[Math.floor(0.025 * a.length)], a[Math.floor(0.975 * a.length)]]; };
  MODELS.forEach((m) => {
    const s = stat(res, m), c = ci(boot[m]), d = ci(bootD[m]);
    console.log(`${NAME[m].padEnd(44)} RMSE ${f3(s.rmse)} [${f3(c[0])}, ${f3(c[1])}]  MAE ${f3(s.mae)}  dRMSE vs mean ${m === 'mean' ? '   -' : (s.rmse - stat(res, 'mean').rmse >= 0 ? '+' : '') + f3(s.rmse - stat(res, 'mean').rmse) + ` [${f3(d[0])}, ${f3(d[1])}]`}`);
  });
  // ranking: within-user Spearman over LORO predictions (users with >=3 held-out ratings and some variation), plus pairwise accuracy
  const ms = MODELS.filter((m) => m !== 'usermean').concat(['quiz']); // usermean is constant within a user: no ranking information
  const sp = {}, pw = {}; ms.forEach((m) => { sp[m] = []; pw[m] = { ok: 0, n: 0 }; });
  let nu = 0;
  users.forEach((u) => {
    const rs = byU[u]; if (rs.length < 3) return;
    let any = false;
    ms.forEach((m) => {
      const pr = rs.map((r) => (m === 'quiz' ? (r.quiz === null ? 0.5 : r.quiz) : r.pred[m])), y = rs.map((r) => r.y), s = ML.spearman(pr, y);
      if (s !== null) { sp[m].push(s); any = true; }
      for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) if (y[i] !== y[j]) {
        pw[m].n++; const d = (pr[i] - pr[j]) * (y[i] - y[j]); pw[m].ok += d > 0 ? 1 : d === 0 ? 0.5 : 0;
      }
    });
    if (any) nu++;
  });
  console.log(`Ranking within user (users with >=3 held-out ratings: ${nu} with defined Spearman; ties/no-variation users dropped)`);
  ms.forEach((m) => {
    const a = sp[m], mean = a.reduce((x, y) => x + y, 0) / (a.length || 1);
    const sd = Math.sqrt(a.reduce((x, y) => x + (y - mean) ** 2, 0) / Math.max(1, a.length - 1)), se = sd / Math.sqrt(a.length || 1);
    console.log(`${(m === 'quiz' ? 'quiz-style profile from own liked places (rank only)' : NAME[m]).padEnd(56)} mean Spearman ${f3(a.length ? mean : null)} +/- ${f3(1.96 * se)} (n=${a.length})  pairwise acc ${f3(pw[m].n ? pw[m].ok / pw[m].n : null)} (${pw[m].n} pairs)`);
  });
}

function louo(all) {
  const res = [];
  [...new Set(all.map((r) => r.u))].forEach((u) => {
    const train = all.filter((r) => r.u !== u), test = all.filter((r) => r.u === u && feats[r.p]);
    if (!test.length) return;
    const mean = ML.fitMean(train), pool = ML.fitPool(train, feats);
    test.forEach((h) => res.push({ u, y: h.r, pred: { mean: ML.predictMean(mean, h.p), pooled: ML.predictPool(pool, feats, h.p) } }));
  });
  return res;
}

if (require.main === module) {
  const all = load(), cat = all.filter((r) => feats[r.p]);
  const users = new Set(all.map((r) => r.u)), cu = {}; cat.forEach((r) => (cu[r.u] = (cu[r.u] || 0) + 1));
  const cnt = (k) => Object.values(cu).filter((n) => n >= k).length;
  console.log('=== DATA ===');
  console.log(`ratings.csv: ${all.length} ratings, ${users.size} users (incl. u000 = owner), ${new Set(all.map((r) => r.p)).size} places`);
  console.log(`catalogue-place ratings (usable by feature models): ${cat.length} from ${Object.keys(cu).length} users; users with >=2: ${cnt(2)}, >=3: ${cnt(3)}, >=4: ${cnt(4)}`);
  const ty = {}; all.forEach((r) => (ty[r.type] = (ty[r.type] || 0) + 1)); console.log('evidence types: ' + JSON.stringify(ty));
  console.log('rating histogram 1..5: ' + [1, 2, 3, 4, 5].map((k) => all.filter((r) => Math.round(r.r) === k).length).join(' '));

  const rng = mulberry(7);
  console.log('\n=== LEAVE-ONE-RATING-OUT (every catalogue rating held out in turn; all models refit each time) ===');
  console.log('Hyperparameters fixed in advance: ' + JSON.stringify(ML.DEFAULTS));
  const res = loro(all); summarize(res, 'ALL evidence types', rng);
  const noRec = loro(load({ noRec: true })); summarize(noRec, 'sentiment/score/rank only (recommendation-only mentions removed)', rng);

  console.log('\n=== SENSITIVITY: lamW (personal-weight shrinkage) -- all evidence; NOT tuned on, shown for transparency ===');
  [0.5, 1, 4, 16, 64].forEach((l) => {
    const r = loro(all, { lamW: l }), e = r.map((x) => x.pred.user - x.y), eb = r.map((x) => x.pred.mean - x.y);
    console.log(`lamW=${String(l).padEnd(4)} per-user ridge RMSE ${f3(ML.rmse(e))}  (place-mean ${f3(ML.rmse(eb))})`);
  });

  console.log('\n=== LEAVE-ONE-USER-OUT (cold start: user fully unseen) ===');
  const lo = louo(all), ev = (m) => lo.map((r) => r.pred[m] - r.y);
  console.log(`n=${lo.length} ratings: place mean RMSE ${f3(ML.rmse(ev('mean')))} MAE ${f3(ML.mae(ev('mean')))}; pooled-feature ridge RMSE ${f3(ML.rmse(ev('pooled')))} MAE ${f3(ML.mae(ev('pooled')))}`);

  // ---- weights diverge from the population ----
  const pool = ML.fitPool(all, feats);
  console.log('\n=== AVERAGE HIDES THE PERSON: per-user learned weights vs pooled (users with >=3 catalogue ratings) ===');
  console.log('dims: ' + ML.DIMS.join(', '));
  console.log('pooled w0: ' + pool.w0.map((x) => x.toFixed(2)).join(' '));
  const rows = [];
  Object.keys(cu).filter((u) => cu[u] >= 3).sort().forEach((u) => {
    const m = ML.fitUser(all.filter((r) => r.u === u), feats, pool), d = m.w.map((x, i) => x - pool.w0[i]);
    const big = d.map((x, i) => [x, i]).sort((a, b) => Math.abs(b[0]) - Math.abs(a[0]))[0];
    rows.push(Math.sqrt(d.reduce((s, x) => s + x * x, 0)));
    console.log(`${u} n=${cu[u]} |w-w0|=${rows[rows.length - 1].toFixed(2)} largest shift: ${ML.DIMS[big[1]]} ${big[0] >= 0 ? '+' : ''}${big[0].toFixed(2)} (user ${m.w[big[1]].toFixed(2)} vs pooled ${pool.w0[big[1]].toFixed(2)})`);
  });
  console.log(`mean |w-w0| = ${f3(rows.reduce((a, b) => a + b, 0) / rows.length)} over ${rows.length} users (lamW=${ML.DEFAULTS.lamW}; strongly shrunk, so these shifts are a lower bound)`);
  const loose = Object.keys(cu).filter((u) => cu[u] >= 3).map((u) => { const m = ML.fitUser(all.filter((r) => r.u === u), feats, pool, { lamW: 0.5 }); return Math.sqrt(m.w.reduce((s, x, i) => s + (x - pool.w0[i]) ** 2, 0)); });
  console.log(`same users at lamW=0.5: mean |w-w0| = ${f3(loose.reduce((a, b) => a + b, 0) / loose.length)} (with 3-5 ratings and 8 weights this is largely noise; divergence is shown, not validated: personal weights did not improve held-out error)`);
  const own = all.filter((r) => r.u === 'u000'), v0 = ML.fitUser(own, feats, pool);
  console.log('u000 (owner, 2 catalogue ratings) weights: ' + ML.DIMS.map((d, i) => `${d} ${v0.w[i].toFixed(2)}`).join(', '));

  fs.writeFileSync(__dirname + '/../app/prior.json', JSON.stringify({
    note: 'Pooled prior fitted offline from ratings.csv by eval/ml_eval.js (beta). Dims are ' + ML.DIMS.join(','),
    dims: ML.DIMS, mu: +pool.mu.toFixed(4), w0: pool.w0.map((x) => +x.toFixed(4)), lamW: ML.DEFAULTS.lamW, lamB: ML.DEFAULTS.lamB,
    nUsers: pool.nUsers, nRatings: pool.nRatings }, null, 1));
  console.log('\nwrote app/prior.json');
}
module.exports = { load, loro, louo, parseCSV };
