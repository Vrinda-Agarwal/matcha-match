/* Pure scoring module (no DOM, no dependencies). Works in browser and node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Scoring = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var FEATURES = ['quality', 'sweetness', 'bitterness', 'flavour', 'ambience', 'vibe', 'price', 'area'];
  var ORD = {
    quality: { side: 0, mixed: 0.5, specialist: 1 },
    sweetness: { low: 0, med: 0.5, high: 1 },
    bitterness: { none: 0, slight: 1 / 3, noticeable: 2 / 3, strong: 1 }
  };
  var DATA_KEY = {
    quality: 'matcha_quality_perception', sweetness: 'sweetness', bitterness: 'bitterness',
    flavour: 'flavour_style', ambience: 'seating_ambience', vibe: 'aesthetics',
    price: 'price_band', area: 'area'
  };
  var FEATURE_LABEL = {
    quality: 'matcha seriousness', sweetness: 'sweetness', bitterness: 'bitterness',
    flavour: 'flavour style', ambience: 'seating', vibe: 'vibe', price: 'price', area: 'area'
  };

  function coded(place, f) {
    var e = place.features && place.features[DATA_KEY[f]];
    return e ? e[0] : null;
  }

  // Normalised feature vector: ordinal -> [0,1], price -> band 1..4, categorical -> string, vibe -> string[]
  function vectorize(place) {
    var v = {};
    FEATURES.forEach(function (f) {
      var raw = coded(place, f);
      if (raw === null || raw === undefined) { v[f] = null; return; }
      v[f] = ORD[f] ? ORD[f][raw] : raw;
      if (v[f] === undefined) v[f] = null;
    });
    return v;
  }

  // Similarity of a target value t to a place value x for feature f, in [0,1]; null if x unknown.
  function featureSim(f, t, x) {
    if (x === null || x === undefined || t === null || t === undefined) return null;
    if (ORD[f]) return 1 - Math.abs(t - x);
    if (f === 'price') return x <= t ? 1 : Math.max(0, 1 - (x - t) / 3); // cheaper than budget is fine
    if (f === 'vibe') {
      if (Array.isArray(t) && Array.isArray(x)) { // place-to-place: Jaccard
        var inter = t.filter(function (a) { return x.indexOf(a) >= 0; }).length;
        var uni = t.length + x.length - inter;
        return uni ? inter / uni : 1;
      }
      return x.indexOf(t) >= 0 ? 1 : 0;
    }
    if (x === 'mixed' || t === 'mixed') return 0.5; // flavour tie label
    return t === x ? 1 : 0;
  }

  // answers -> profile {targets, weights}. 'any' or missing => weight 0. priority features get weight 2.
  var BITTER_T = { none: 0, slight: 1 / 3, strong: 1 };
  var SWEET_T = { low: 0, med: 0.5, high: 1 };
  function quizToProfile(answers) {
    var targets = {}, weights = {};
    var prio = answers.priority || [];
    FEATURES.forEach(function (f) {
      var a = answers[f];
      if (a === undefined || a === null || a === 'any') { targets[f] = null; weights[f] = 0; return; }
      var t = a;
      if (f === 'sweetness') t = SWEET_T[a];
      if (f === 'bitterness') t = BITTER_T[a];
      if (f === 'quality') t = ORD.quality[a];
      if (f === 'price') t = Number(a);
      targets[f] = t;
      weights[f] = prio.indexOf(f) >= 0 ? 2 : 1;
    });
    return { targets: targets, weights: weights };
  }

  // Weighted similarity; unknown place values contribute neutral 0.5 (documented).
  function score(profile, place) {
    var vec = place.vec || vectorize(place);
    var num = 0, den = 0, parts = [];
    FEATURES.forEach(function (f) {
      var w = profile.weights[f] || 0;
      if (w <= 0) return;
      var s = featureSim(f, profile.targets[f], vec[f]);
      var known = s !== null;
      num += w * (known ? s : 0.5);
      den += w;
      parts.push({ feature: f, label: FEATURE_LABEL[f], weight: w, sim: known ? s : null, known: known, value: coded(place, f) });
    });
    return { score: den ? num / den : 0, parts: parts };
  }

  function rank(profile, places) {
    return places.map(function (p) {
      var r = score(profile, p);
      return { place: p, score: r.score, parts: r.parts };
    }).sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      return a.place.name < b.place.name ? -1 : 1;
    });
  }

  // Human-readable reasons.
  function explain(parts) {
    var matches = [], partial = [], misses = [], unknown = [];
    parts.slice().sort(function (a, b) { return b.weight - a.weight; }).forEach(function (p) {
      if (!p.known) unknown.push(p);
      else if (p.sim >= 0.99) matches.push(p);
      else if (p.sim >= 0.5) partial.push(p);
      else misses.push(p);
    });
    return { matches: matches, partial: partial, misses: misses, unknown: unknown };
  }

  // Kendall tau-b between two numeric arrays (same length, aligned).
  function kendallTau(a, b) {
    var n = a.length, c = 0, d = 0, ta = 0, tb = 0;
    for (var i = 0; i < n; i++) for (var j = i + 1; j < n; j++) {
      var da = Math.sign(a[i] - a[j]), db = Math.sign(b[i] - b[j]);
      if (da === 0 && db === 0) continue;
      if (da === 0) ta++; else if (db === 0) tb++;
      else if (da === db) c++; else d++;
    }
    var den = Math.sqrt((c + d + ta) * (c + d + tb));
    return den === 0 ? null : (c - d) / den;
  }

  // Place-to-place similarity: mean per-feature similarity over features known in both. null if no overlap.
  function placeSimilarity(va, vb) {
    var s = 0, n = 0;
    FEATURES.forEach(function (f) {
      var x = featureSim(f, va[f], vb[f]);
      if (x !== null) { s += x; n++; }
    });
    return n ? s / n : null;
  }

  // Optional local feedback: nudges weights towards features that agreed (thumbs up) or disagreed (down).
  // Session-only tweak, NOT learning from a population.
  function applyFeedback(profile, place, thumb, eta) {
    eta = eta === undefined ? 0.5 : eta;
    var sign = thumb === 'up' ? 1 : -1;
    var res = score(profile, place), weights = {};
    FEATURES.forEach(function (f) { weights[f] = profile.weights[f] || 0; });
    res.parts.forEach(function (p) {
      if (!p.known) return;
      weights[p.feature] = Math.min(3, Math.max(0.25, weights[p.feature] + sign * eta * (p.sim - 0.5)));
    });
    return { targets: profile.targets, weights: weights };
  }

  return { FEATURES: FEATURES, FEATURE_LABEL: FEATURE_LABEL, vectorize: vectorize, featureSim: featureSim,
    quizToProfile: quizToProfile, score: score, rank: rank, explain: explain, kendallTau: kendallTau,
    placeSimilarity: placeSimilarity, applyFeedback: applyFeedback };
});
