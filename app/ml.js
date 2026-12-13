/* Small ML module (no deps; browser + node). Models for predicting a person's rating (1-5) of a place.
   Beta. Everything runs client-side. See README for method and measured results. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./scoring.js'));
  else root.ML = factory(root.Scoring);
})(typeof self !== 'undefined' ? self : this, function (S) {
  'use strict';

  var DIMS = ['quality', 'sweetness', 'price', 'dessert', 'fruit', 'classic', 'indiranagar', 'cozy'];
  var DIM_LABEL = { quality: 'matcha seriousness', sweetness: 'sweetness', price: 'price', dessert: 'dessert-style drinks',
    fruit: 'fruit-forward drinks', classic: 'classic matcha', indiranagar: 'Indiranagar location', cozy: 'cozy small space' };
  var DEFAULTS = { lamW: 4, lamB: 2, lamPool: 1, shrinkSim: 3, mfK: 2, mfLam: 1.5, mfIters: 60 };

  // ---- features: unknown -> NaN here, imputed with catalogue column mean (=> zero after centering) ----
  function rawFeatures(place) {
    var v = S.vectorize(place);
    var nn = function (x) { return x === null || x === undefined ? NaN : x; };
    return [nn(v.quality), nn(v.sweetness), v.price === null ? NaN : (v.price - 1) / 3,
      v.flavour === null ? NaN : +(v.flavour === 'dessert'), v.flavour === null ? NaN : +(v.flavour === 'fruit-forward'),
      v.flavour === null ? NaN : +(v.flavour === 'classic'), v.area === null ? NaN : +(v.area === 'Indiranagar'),
      v.ambience === null ? NaN : +(v.ambience === 'cozy-small')];
  }
  // returns {id: [..8 numbers..]} imputed and centred on catalogue means
  function featureTable(places) {
    var raw = places.map(rawFeatures), d = DIMS.length, mean = [], out = {};
    for (var j = 0; j < d; j++) {
      var s = 0, n = 0;
      raw.forEach(function (r) { if (!isNaN(r[j])) { s += r[j]; n++; } });
      mean.push(n ? s / n : 0);
    }
    places.forEach(function (p, i) { out[p.id] = raw[i].map(function (x, j) { return (isNaN(x) ? mean[j] : x) - mean[j]; }); });
    return out;
  }

  // ---- tiny linear algebra: solve (A) x = b by Gaussian elimination with partial pivoting ----
  function solve(A, b) {
    var n = b.length, M = A.map(function (r, i) { return r.concat([b[i]]); });
    for (var c = 0; c < n; c++) {
      var p = c;
      for (var r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      var t = M[c]; M[c] = M[p]; M[p] = t;
      var piv = M[c][c] || 1e-12;
      for (r = c + 1; r < n; r++) { var f = M[r][c] / piv; for (var k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
    }
    var x = new Array(n);
    for (var i = n - 1; i >= 0; i--) {
      var s = M[i][n];
      for (var k2 = i + 1; k2 < n; k2++) s -= M[i][k2] * x[k2];
      x[i] = s / (M[i][i] || 1e-12);
    }
    return x;
  }
  function dot(a, b) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }

  // ratings: [{u, p, r}], feats: featureTable. Only rows whose place has features are used.
  // Ridge: minimise sum (r - mu - b - w.x)^2 + lamW*|w - w0|^2 + lamB*b^2 ; w0 = null => 0
  function ridgeFit(rows, feats, w0, lam, withBias, mu) {
    var d = DIMS.length, n = d + (withBias ? 1 : 0), A = [], b = [], i, j;
    for (i = 0; i < n; i++) { A.push(new Array(n).fill(0)); b.push(0); }
    rows.forEach(function (row) {
      var x = feats[row.p].slice(); if (withBias) x.push(1);
      var y = row.r - mu;
      for (i = 0; i < n; i++) { b[i] += x[i] * y; for (j = 0; j < n; j++) A[i][j] += x[i] * x[j]; }
    });
    for (i = 0; i < d; i++) { A[i][i] += lam.w; b[i] += lam.w * (w0 ? w0[i] : 0); }
    if (withBias) A[d][d] += lam.b;
    var sol = solve(A, b);
    return { w: sol.slice(0, d), b: withBias ? sol[d] : 0 };
  }

  // Population prior: pooled weights w0 with per-user bias (alternating ridge), global mean mu.
  function fitPool(ratings, feats, opt) {
    opt = Object.assign({}, DEFAULTS, opt || {});
    var rows = ratings.filter(function (r) { return feats[r.p]; });
    var mu = rows.reduce(function (s, r) { return s + r.r; }, 0) / (rows.length || 1);
    var w0 = new Array(DIMS.length).fill(0), bias = {}, it, users = {};
    rows.forEach(function (r) { (users[r.u] = users[r.u] || []).push(r); });
    for (it = 0; it < 8; it++) {
      Object.keys(users).forEach(function (u) { // user bias given w0, shrunk
        var res = 0; users[u].forEach(function (r) { res += r.r - mu - dot(w0, feats[r.p]); });
        bias[u] = res / (users[u].length + opt.lamB);
      });
      var adj = rows.map(function (r) { return { p: r.p, r: r.r - bias[r.u] }; });
      w0 = ridgeFit(adj, feats, null, { w: opt.lamPool, b: 0 }, false, mu).w;
    }
    return { mu: mu, w0: w0, nUsers: Object.keys(users).length, nRatings: rows.length };
  }

  // Per-user fit, shrunk toward pooled weights (hierarchical / partial pooling). Zero ratings => pooled model.
  function fitUser(userRows, feats, pool, opt) {
    opt = Object.assign({}, DEFAULTS, opt || {});
    var rows = userRows.filter(function (r) { return feats[r.p]; });
    var fit = ridgeFit(rows, feats, pool.w0, { w: opt.lamW, b: opt.lamB }, true, pool.mu);
    return { w: fit.w, b: fit.b, mu: pool.mu, n: rows.length, w0: pool.w0 };
  }
  function predictUser(model, feats, placeId) {
    var x = feats[placeId]; if (!x) return model.mu + model.b;
    return clip(model.mu + model.b + dot(model.w, x));
  }
  function clip(v) { return Math.min(5, Math.max(1, v)); }

  // Pooled-only (no personal weights): mu + user bias(unknown => 0) + w0.x
  function predictPool(pool, feats, placeId) {
    var x = feats[placeId]; return x ? clip(pool.mu + dot(pool.w0, x)) : pool.mu;
  }

  // ---- baseline: average rating per place (fallback global mean) ----
  function fitMean(ratings) {
    var s = {}, n = {}, g = 0, gn = 0;
    ratings.forEach(function (r) { s[r.p] = (s[r.p] || 0) + r.r; n[r.p] = (n[r.p] || 0) + 1; g += r.r; gn++; });
    return { s: s, n: n, g: gn ? g / gn : 3 };
  }
  function predictMean(m, p) { return m.n[p] ? m.s[p] / m.n[p] : m.g; }

  // ---- collaborative: item-item neighbourhood on the bipartite user-place graph (link prediction analogue) ----
  function fitItemItem(ratings, opt) {
    opt = Object.assign({}, DEFAULTS, opt || {});
    var mean = fitMean(ratings), byU = {}, sim = {};
    ratings.forEach(function (r) { (byU[r.u] = byU[r.u] || []).push(r); });
    // adjusted cosine over co-raters (centred by user mean), shrunk by n/(n+shrinkSim)
    var num = {}, da = {}, db = {}, cnt = {};
    Object.keys(byU).forEach(function (u) {
      var rs = byU[u]; if (rs.length < 2) return;
      var um = rs.reduce(function (s, r) { return s + r.r; }, 0) / rs.length;
      for (var i = 0; i < rs.length; i++) for (var j = 0; j < rs.length; j++) {
        if (i === j) continue;
        var k = rs[i].p + '|' + rs[j].p, a = rs[i].r - um, b = rs[j].r - um;
        num[k] = (num[k] || 0) + a * b; da[k] = (da[k] || 0) + a * a; db[k] = (db[k] || 0) + b * b; cnt[k] = (cnt[k] || 0) + 1;
      }
    });
    Object.keys(num).forEach(function (k) {
      var den = Math.sqrt(da[k] * db[k]);
      sim[k] = den ? (num[k] / den) * cnt[k] / (cnt[k] + opt.shrinkSim) : 0;
    });
    return { mean: mean, sim: sim, byU: byU };
  }
  // r_hat(u,i) = mean_i + sum_j sim(i,j)(r_uj - mean_j) / (sum|sim| + 1)   (the +1 damps toward the item mean)
  function predictItemItem(m, userRows, p) {
    var base = predictMean(m.mean, p), num = 0, den = 0;
    userRows.forEach(function (r) {
      if (r.p === p) return;
      var s = m.sim[p + '|' + r.p]; if (!s) return;
      num += s * (r.r - predictMean(m.mean, r.p)); den += Math.abs(s);
    });
    return clip(base + (den ? num / (den + 1) : 0));
  }

  // ---- matrix factorisation (rank k, SGD-free ALS-style via ridge; deterministic init) ----
  function fitMF(ratings, opt) {
    opt = Object.assign({}, DEFAULTS, opt || {});
    var k = opt.mfK, mu = fitMean(ratings).g, users = {}, items = {}, byU = {}, byI = {}, seed = 12345;
    function rnd() { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648 - 0.5; }
    ratings.forEach(function (r) {
      (byU[r.u] = byU[r.u] || []).push(r); (byI[r.p] = byI[r.p] || []).push(r);
    });
    Object.keys(byU).forEach(function (u) { users[u] = { b: 0, v: Array.from({ length: k }, function () { return 0.1 * rnd(); }) }; });
    Object.keys(byI).forEach(function (i) { items[i] = { b: 0, v: Array.from({ length: k }, function () { return 0.1 * rnd(); }) }; });
    function upd(ent, list, other, key) {
      var n = k + 1, A = [], b = [], i, j;
      for (i = 0; i < n; i++) { A.push(new Array(n).fill(0)); b.push(0); }
      list.forEach(function (r) {
        var o = other[r[key]], x = o.v.concat([1]), y = r.r - mu - o.b;
        // ent = [v, b]: model r = mu + ent.b + o.b + ent.v . o.v  => regress y on o.v with own bias
        var xx = o.v.concat([1]);
        for (i = 0; i < n; i++) { b[i] += xx[i] * y; for (j = 0; j < n; j++) A[i][j] += xx[i] * xx[j]; }
      });
      for (i = 0; i < k; i++) A[i][i] += opt.mfLam;
      A[k][k] += opt.mfLam / 2;
      var sol = solve(A, b); ent.v = sol.slice(0, k); ent.b = sol[k];
    }
    for (var it = 0; it < opt.mfIters; it++) {
      Object.keys(users).forEach(function (u) { upd(users[u], byU[u], items, 'p'); });
      Object.keys(items).forEach(function (i) { upd(items[i], byI[i], users, 'u'); });
    }
    return { mu: mu, users: users, items: items };
  }
  function predictMF(m, u, p) {
    var it = m.items[p], us = m.users[u];
    if (!it) return clip(m.mu + (us ? us.b : 0));
    return clip(m.mu + it.b + (us ? us.b + dot(us.v, it.v) : 0));
  }

  // ---- metrics ----
  function rmse(e) { return Math.sqrt(e.reduce(function (s, x) { return s + x * x; }, 0) / e.length); }
  function mae(e) { return e.reduce(function (s, x) { return s + Math.abs(x); }, 0) / e.length; }
  function ranks(a) {
    var idx = a.map(function (v, i) { return i; }).sort(function (x, y) { return a[x] - a[y]; }), r = new Array(a.length), i = 0;
    while (i < idx.length) {
      var j = i; while (j + 1 < idx.length && a[idx[j + 1]] === a[idx[i]]) j++;
      for (var k = i; k <= j; k++) r[idx[k]] = (i + j) / 2 + 1; i = j + 1;
    }
    return r;
  }
  function spearman(a, b) {
    if (a.length < 3) return null;
    var ra = ranks(a), rb = ranks(b), ma = ra.reduce(function (s, x) { return s + x; }, 0) / ra.length, mb = ma, c = 0, va = 0, vb = 0;
    for (var i = 0; i < ra.length; i++) { c += (ra[i] - ma) * (rb[i] - mb); va += Math.pow(ra[i] - ma, 2); vb += Math.pow(rb[i] - mb, 2); }
    return va && vb ? c / Math.sqrt(va * vb) : null;
  }

  // ---- browser helper: personalised ranking from the user's own ratings, shrunk toward the shipped prior ----
  // priorJson: {mu, w0, dims, lamW, lamB}; ratings: {placeId: 1..5}; returns {rows, weights, delta}
  function personalise(places, priorJson, ratings, lamW) {
    var feats = featureTable(places), pool = { mu: priorJson.mu, w0: priorJson.w0 };
    var rows = Object.keys(ratings).filter(function (p) { return feats[p]; }).map(function (p) { return { u: 'me', p: p, r: ratings[p] }; });
    var model = fitUser(rows, feats, pool, { lamW: lamW || priorJson.lamW, lamB: priorJson.lamB });
    var out = places.map(function (p) {
      var pred = predictUser(model, feats, p.id), contrib = DIMS.map(function (d, i) { return { dim: d, label: DIM_LABEL[d], value: model.w[i] * feats[p.id][i] }; });
      return { place: p, pred: pred, rated: ratings[p.id] !== undefined, contrib: contrib };
    });
    var delta = DIMS.map(function (d, i) { return { dim: d, label: DIM_LABEL[d], personal: model.w[i], pooled: pool.w0[i], diff: model.w[i] - pool.w0[i] }; });
    return { rows: out, model: model, delta: delta, n: rows.length };
  }

  return { DIMS: DIMS, DIM_LABEL: DIM_LABEL, DEFAULTS: DEFAULTS, featureTable: featureTable, solve: solve, fitPool: fitPool,
    fitUser: fitUser, predictUser: predictUser, predictPool: predictPool, fitMean: fitMean, predictMean: predictMean,
    fitItemItem: fitItemItem, predictItemItem: predictItemItem, fitMF: fitMF, predictMF: predictMF,
    rmse: rmse, mae: mae, spearman: spearman, ranks: ranks, personalise: personalise };
});
