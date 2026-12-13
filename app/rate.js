/* "Rate places you've tried" (beta). Client-side only: nothing is sent or stored anywhere.
   Fits a per-person ridge model in the browser from your ratings, shrunk toward a pooled prior (prior.json). */
(function () {
  'use strict';
  var ML = window.ML, host = document.getElementById('rate-list'), out = document.getElementById('rate-out');
  if (!host || !ML) return;
  var places = [], prior = null, ratings = {};
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; }
  function chip(name, value, label, checked) {
    var l = el('label'), i = el('input'); i.type = 'radio'; i.name = name; i.value = value; i.checked = checked;
    var f = el('span', 'chip'), t = el('span', '', label); f.appendChild(t); l.appendChild(i); l.appendChild(f); return l;
  }
  function build() {
    host.textContent = '';
    places.forEach(function (p) {
      var fs = el('fieldset', 'rate-row'), lg = el('legend', '', p.name);
      fs.appendChild(lg);
      var c = el('div', 'chips rate-chips');
      c.appendChild((function(){var l=chip('r-' + p.id, '0', '\u2013', true);l.querySelector('input').setAttribute('aria-label', p.name + ': not tried');return l;})());
      for (var k = 1; k <= 5; k++) { var l = chip('r-' + p.id, String(k), String(k), false); l.querySelector('input').setAttribute('aria-label', p.name + ': ' + k + ' out of 5'); c.appendChild(l); }
      fs.appendChild(c); host.appendChild(fs);
    });
  }
  function fmt(x) { return (x >= 0 ? '+' : '') + x.toFixed(2); }
  function show() {
    var n = Object.keys(ratings).length;
    out.textContent = '';
    document.getElementById('rate-count').textContent = n + ' rated';
    if (n < 2) { out.appendChild(el('p', 'hint', n ? 'Rate at least one more place to see a personal ranking.' : 'Rate at least 2 places you have tried (1 = disliked, 5 = loved).')); return; }
    var res = ML.personalise(places, prior, ratings);
    var rows = res.rows.slice().sort(function (a, b) { return b.pred - a.pred || (a.place.name < b.place.name ? -1 : 1); });
    var h = el('h3', '', 'Your personal ranking (estimated rating)'); out.appendChild(h);
    var ol = el('ol', 'rate-results');
    rows.forEach(function (r) {
      var li = el('li', r.rated ? 'rated' : '');
      li.appendChild(el('b', '', r.place.name));
      li.appendChild(el('span', 'est', ' ' + r.pred.toFixed(1) + ' / 5' + (r.rated ? ' (you gave ' + ratings[r.place.id] + ')' : ' est.')));
      var c = r.contrib.slice().sort(function (a, b) { return Math.abs(b.value) - Math.abs(a.value); }).filter(function (x) { return Math.abs(x.value) >= 0.03; }).slice(0, 2);
      if (!r.rated) li.appendChild(el('small', '', c.length ? 'Because: ' + c.map(function (x) { return (x.value > 0 ? 'more ' : 'less ') + x.label.replace(/^(\w)/, function (m) { return m.toLowerCase(); }); }).join(', ') + ' than average' : 'Close to the average place for your profile'));
      ol.appendChild(li);
    });
    out.appendChild(ol);
    var d = res.delta.slice().sort(function (a, b) { return Math.abs(b.diff) - Math.abs(a.diff); }).slice(0, 3);
    out.appendChild(el('h3', '', 'You vs the Reddit sample average'));
    var ul = el('ul', 'rate-delta');
    d.forEach(function (x) {
      ul.appendChild(el('li', '', x.label + ': yours ' + fmt(x.personal) + ' vs sample ' + fmt(x.pooled) + ' (' + (Math.abs(x.diff) < 0.05 ? 'about the same' : x.diff > 0 ? 'you weight it higher' : 'you weight it lower') + ')'));
    });
    out.appendChild(ul);
    out.appendChild(el('p', 'hint', 'With ' + n + ' rating' + (n === 1 ? '' : 's') + ', your weights are pulled strongly toward the sample (shrinkage), so shifts are small. In offline tests this did not predict held-out ratings better than a plain average, so treat it as exploratory.'));
    var a = document.getElementById('announce'); if (a) a.textContent = 'Personal ranking updated from ' + n + ' ratings.';
  }
  host.addEventListener('change', function (e) {
    var id = e.target.name.slice(2), v = Number(e.target.value);
    if (v) ratings[id] = v; else delete ratings[id];
    show();
  });
  document.getElementById('rate-reset').addEventListener('click', function () { ratings = {}; build(); show(); });
  Promise.all([fetch('data.json?v=3').then(function (r) { return r.json(); }), fetch('prior.json?v=3').then(function (r) { return r.json(); })])
    .then(function (a) {
      places = a[0].places; prior = a[1];
      document.getElementById('rate-meta').textContent = 'Pooled prior from ' + prior.nRatings + ' ratings by ' + prior.nUsers + ' people (public Reddit posts, pseudonymised).';
      build(); show(); document.getElementById('rate').hidden = false;
    })
    .catch(function () { /* the quiz still works without this section */ });
})();
