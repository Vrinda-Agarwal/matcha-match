(function () {
  'use strict';
  var S = window.Scoring;
  var QUESTIONS = [
    { f: 'sweetness', q: 'How sweet do you like it?', hint: 'Places are coded from menu items, not from tasting.', o: [['low', 'Barely sweet'], ['med', 'Medium'], ['high', 'Very sweet']] },
    { f: 'bitterness', q: 'Bitterness tolerance?', o: [['none', 'None, please'], ['slight', 'A little'], ['strong', 'Bring it on']] },
    { f: 'flavour', q: 'Flavour style?', o: [['classic', 'Classic latte / whisk'], ['fruit-forward', 'Fruit-forward'], ['dessert', 'Dessert-like']] },
    { f: 'ambience', q: 'Seating and space?', o: [['cozy-small', 'Cozy and small'], ['spacious', 'Spacious'], ['grab-and-go', 'Grab-and-go']] },
    { f: 'vibe', q: 'Vibe?', o: [['photogenic', 'Photogenic'], ['quiet-calm', 'Quiet / journaling / work'], ['lively-quirky', 'Lively / quirky']] },
    { f: 'price', q: 'Budget per person?', o: [['1', 'Under Rs250'], ['2', 'Up to Rs350'], ['3', 'Up to Rs450'], ['4', 'Splurge ok']] },
    { f: 'area', q: 'Area?', o: [['Indiranagar', 'Indiranagar'], ['Koramangala', 'Koramangala'], ['Central', 'Central', 'Ashok Nagar, Church St, Vasanth Nagar, Victoria Layout, Domlur'], ['South', 'JP Nagar / Jayanagar (South)'], ['South-East', 'HSR / Bellandur / Sarjapur'], ['East', 'Whitefield'], ['North-East', 'HRBR / Kalyan Nagar']] },
    { f: 'quality', q: 'Matcha seriousness?', hint: '"Fine as a side item" ranks places where matcha is a side item higher. To ignore this, choose "Don\'t mind".', o: [['specialist', 'Specialist / ceremonial'], ['side', 'Fine as a side item']] }
  ];
  var PRIO_LABEL = { sweetness: 'Sweetness', bitterness: 'Bitterness', flavour: 'Flavour', ambience: 'Seating', vibe: 'Vibe', price: 'Budget', area: 'Area', quality: 'Matcha seriousness' };
  // Display names for the keys and coded values in data.json (see CODEBOOK.md).
  var DATA_KEY = { quality: 'matcha_quality_perception', sweetness: 'sweetness', bitterness: 'bitterness', flavour: 'flavour_style', ambience: 'seating_ambience', vibe: 'aesthetics', price: 'price_band', area: 'area' };
  var DETAIL_LABEL = { quality: 'Matcha seriousness (from source claims, not tasted)', sweetness: 'Sweetness (inferred from menu)', bitterness: 'Bitterness (from review remarks)', flavour: 'Flavour style', ambience: 'Seating', vibe: 'Vibe', price: 'Price per person', area: 'Area' };
  var VALUE_LABEL = {
    quality: { specialist: 'Specialist', mixed: 'Mixed', side: 'Side item' },
    sweetness: { low: 'Low', med: 'Medium', high: 'High' },
    bitterness: { none: 'None', slight: 'Slight', noticeable: 'Noticeable', strong: 'Strong' },
    flavour: { classic: 'Classic', 'fruit-forward': 'Fruit-forward', dessert: 'Dessert-style', mixed: 'Mixed (a tie)' },
    ambience: { 'cozy-small': 'Cosy and small', spacious: 'Spacious', 'grab-and-go': 'Grab-and-go' },
    vibe: { photogenic: 'Photogenic', 'quiet-calm': 'Quiet / calm', 'lively-quirky': 'Lively / quirky' },
    price: { 1: 'Under Rs250', 2: 'Rs250 to 349', 3: 'Rs350 to 449', 4: 'Rs450 or more' }
  };
  var SOURCE_NAME = { HER: "Owner's screenshots", LBB: 'LBB', CT: 'Curly Tales', ESQ: 'Esquire India', HG: 'Homegrown', DIST: 'District', SWG: 'Swiggy Dineout', TRIB: 'Tribune India', PL: 'PlateLicker', CHAW: 'Cha Wellness brand blog, promotional', NOD: 'The Nod', KATHE: 'Kathe Coffee site', SWGCY: 'Swiggy Dineout', DISTB: 'District blog', RI: 'Restaurant India', PLI: 'PlateLicker', PLH: 'PlateLicker', EZ: 'EazyDiner', LBBFP: 'LBB' };
  var STATES = [['matches', 'match', 'Match'], ['partial', 'near', 'Near'], ['misses', 'miss', 'Miss'], ['unknown', 'unknown', 'Unknown']];

  var data, places, answers = {}, priority = [], feedbackProfile = null;
  var cards = {}, lastRanks = null, lastInput = null, nudgeCount = 0, announceTimer = null, built = false, retried = false;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function icon(name, cls) {
    var ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), u = document.createElementNS(ns, 'use');
    s.setAttribute('class', cls || 'ico'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
    u.setAttribute('href', '#' + name); s.appendChild(u); return s;
  }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many || one + 's'); }
  function question(f) { return QUESTIONS.filter(function (q) { return q.f === f; })[0]; }
  function answerLabel(f) { var o = question(f).o.filter(function (x) { return x[0] === answers[f]; })[0]; return o ? o[1] : "Don't mind"; }
  function behaviour() { return reduceMotion.matches ? 'auto' : 'smooth'; }

  /* ---------- Quiz ---------- */
  function chip(name, value, label, type, checked, sub) {
    var l = el('label'), i = el('input'); i.type = type; i.name = name; i.value = value; i.checked = !!checked;
    var face = el('span', 'chip'), mark = el('span', 'mark'), text = el('span', '', label);
    mark.setAttribute('aria-hidden', 'true');
    if (sub) { text.appendChild(el('span', 'vh', ', ')); text.appendChild(el('small', '', sub)); }
    face.appendChild(mark); face.appendChild(text); l.appendChild(i); l.appendChild(face); return l;
  }

  function buildQuiz() {
    var host = $('questions'), bar = $('progress');
    host.textContent = bar.textContent = $('priority').textContent = '';
    QUESTIONS.forEach(function (q, n) {
      var fs = el('fieldset', 'q'); fs.id = 'q-' + q.f;
      var lg = el('legend'), num = el('span', 'q-num', String(n + 1)); num.setAttribute('aria-hidden', 'true');
      lg.appendChild(num); lg.appendChild(el('span', 'q-title', q.q)); fs.appendChild(lg);
      var hint = q.hint;
      if (q.f === 'bitterness') {
        var k = places.filter(function (p) { return p.vec.bitterness !== null; }).length;
        hint = 'Recorded for only ' + k + ' of ' + places.length + ' places.';
      }
      if (hint) { var h = el('p', 'hint', hint); h.id = 'hint-' + q.f; fs.setAttribute('aria-describedby', h.id); fs.appendChild(h); }
      var c = el('div', 'chips');
      c.appendChild(chip(q.f, 'any', "Don't mind", 'radio', true));
      q.o.forEach(function (o) { c.appendChild(chip(q.f, o[0], o[1], 'radio', false, o[2])); });
      fs.appendChild(c); host.appendChild(fs);
      bar.appendChild(el('i'));
    });
    var pc = $('priority');
    Object.keys(PRIO_LABEL).forEach(function (k) { pc.appendChild(chip('priority', k, PRIO_LABEL[k], 'checkbox', false)); });
  }

  function readQuiz() {
    answers = {}; priority = [];
    QUESTIONS.forEach(function (q) {
      var c = document.querySelector('input[name="' + q.f + '"]:checked'); answers[q.f] = c ? c.value : 'any';
    });
    document.querySelectorAll('input[name="priority"]:checked').forEach(function (c) { priority.push(c.value); });
    answers.priority = priority;
  }

  function updateQuizState() {
    var done = 0;
    QUESTIONS.forEach(function (q) { var on = answers[q.f] !== 'any'; if (on) done++; $('q-' + q.f).classList.toggle('answered', on); });
    $('progress-text').textContent = done + ' of ' + QUESTIONS.length + ' answered';
    $('progress').querySelectorAll('i').forEach(function (i, n) { i.classList.toggle('on', n < done); });
    var full = priority.length >= 2;
    document.querySelectorAll('input[name="priority"]').forEach(function (i) {
      if (full && !i.checked) i.setAttribute('aria-disabled', 'true'); else i.removeAttribute('aria-disabled');
    });
    $('prio-count').textContent = 'Pick up to 2 (counted double). ' + priority.length + ' of 2 chosen.' + (full ? ' Untick one to choose another.' : '');
    var idle = priority.filter(function (f) { return answers[f] === 'any'; }).map(function (f) { return PRIO_LABEL[f]; });
    prioMessage(idle.length ? idle.join(' and ') + ': counting double has no effect while that question is on "Don\'t mind".' : '');
    return done;
  }
  function prioMessage(t) { var m = $('prio-msg'); m.textContent = t; m.hidden = !t; }

  function announce(text) {
    clearTimeout(announceTimer);
    announceTimer = setTimeout(function () { $('announce').textContent = text; }, 450);
  }

  /* ---------- Cards ---------- */
  function sourceLinks(keys) {
    var wrap = el('div', 'srcs');
    keys.forEach(function (k) {
      var s = data.sources[k]; if (!s) return;
      var name = (SOURCE_NAME[k] || k) + ' (' + k + ')', node;
      if (s.url) {
        node = el('a', 'src', name); node.href = s.url; node.target = '_blank'; node.rel = 'noopener';
        node.appendChild(icon('i-ext', 'ext')); node.appendChild(el('span', 'vh', ', opens in a new tab'));
      } else { node = el('span', 'src', name + ', no public link'); }
      node.title = s.label; wrap.appendChild(node);
    });
    return wrap;
  }

  function valueText(f, v, place) {
    if (v === null || v === undefined) return 'Unknown';
    if (f === 'area') return v;
    var m = VALUE_LABEL[f] || {};
    return (Array.isArray(v) ? v : [v]).map(function (x) { return m[x] || String(x); }).join(', ');
  }

  function createCard(p) {
    var li = el('li', 'card'), c = { li: li };
    var head = el('div', 'card-head');
    c.rank = el('p', 'rank'); head.appendChild(c.rank);
    var who = el('div'); who.appendChild(el('h3', '', p.name)); who.appendChild(el('p', 'area', p.area)); head.appendChild(who);
    c.score = el('p', 'score'); c.pct = el('b'); c.score.appendChild(c.pct); c.score.appendChild(el('span', '', 'match')); head.appendChild(c.score);
    li.appendChild(head);
    c.meter = el('div', 'meter'); c.meter.setAttribute('aria-hidden', 'true'); c.fill = el('span'); c.meter.appendChild(c.fill); li.appendChild(c.meter);
    c.flags = el('p', 'flags'); li.appendChild(c.flags);
    c.known = el('p', 'known'); li.appendChild(c.known);
    c.whyHead = el('p', 'why-head', 'What is recorded here, against your answers'); li.appendChild(c.whyHead);
    c.why = el('ul', 'why'); c.why.setAttribute('aria-label', 'How ' + p.name + ' fits your answers'); li.appendChild(c.why);

    var facts = el('dl', 'facts');
    function fact(term, desc) { var d = el('div'); d.appendChild(el('dt', '', term)); var dd = el('dd', '', desc); d.appendChild(dd); facts.appendChild(d); return dd; }
    var rt = p.rating;
    var dd = fact('Public rating', rt ? rt.value + (rt.count ? ' (' + rt.count + ' ratings)' : ' (count not given)') + (/^as /.test(rt.platform) ? ', ' : ' on ') + rt.platform + ', read ' + rt.date : 'none recorded');
    if (rt && rt.note) dd.appendChild(el('span', 'rnote', 'Note: ' + rt.note));
    fact('Review text', p.reviews);
    li.appendChild(facts);
    var cav = el('p', 'caveat'); cav.appendChild(el('strong', '', 'Caveat: ')); cav.appendChild(document.createTextNode(p.caveat)); li.appendChild(cav);

    var d = el('details'); c.summary = el('summary'); c.summaryText = el('span'); c.summary.appendChild(c.summaryText);
    c.summary.appendChild(el('span', 'vh', ' for ' + p.name)); d.appendChild(c.summary);
    c.evidence = el('div', 'ev-body'); d.appendChild(c.evidence); li.appendChild(d);

    c.fb = el('div', 'fb');
    [['up', 'Thumbs up'], ['down', 'Thumbs down']].forEach(function (t) {
      var b = el('button', 'btn'); b.type = 'button';
      b.appendChild(icon('i-thumb-' + t[0])); b.appendChild(el('span', '', t[1])); b.appendChild(el('span', 'vh', ' for ' + p.name));
      b.addEventListener('click', function () { thumb(p, t[0], b); });
      c.fb.appendChild(b);
    });
    li.appendChild(c.fb);
    return c;
  }

  function pill(state) {
    var s = el('span', 'pill st-' + state[1]); s.appendChild(icon('i-' + state[1])); s.appendChild(document.createTextNode(state[2])); return s;
  }

  function evidenceBlock(p, f, part, state, nudged) {
    var e = p.features[DATA_KEY[f]], box = el('div', 'ev'), top = el('div', 'ev-top');
    if (state) top.appendChild(pill(state));
    top.appendChild(el('span', 'ev-name', DETAIL_LABEL[f])); box.appendChild(top);
    var dl = el('dl');
    function row(t, v) { var d = el('div'); d.appendChild(el('dt', '', t)); d.appendChild(el('dd', '', v)); dl.appendChild(d); }
    if (part) {
      var weight = nudged ? ' (weight ' + (Math.round(part.weight * 100) / 100) + ' after thumbs)' : part.weight > 1 ? ' (counted double)' : '';
      row('You chose', answerLabel(f) + weight);
    }
    row('Recorded', e ? valueText(f, e[0], p) : 'Unknown (no source support)' + (part ? ', counted as a neutral 0.5' : ''));
    box.appendChild(dl);
    if (e) {
      var q = el('p', 'quote'); q.appendChild(el('span', 'vh', 'Evidence: ')); q.appendChild(document.createTextNode(e[1])); box.appendChild(q);
      box.appendChild(sourceLinks(e[2].split('+')));
    }
    return box;
  }

  function fillCard(c, r, n, profile, tied, move) {
    var p = r.place, ranked = !!profile;
    c.li.classList.toggle('first', ranked && n === 1);
    c.rank.hidden = c.score.hidden = c.meter.hidden = c.known.hidden = c.whyHead.hidden = c.why.hidden = c.fb.hidden = !ranked;
    c.flags.textContent = ''; c.why.textContent = ''; c.evidence.textContent = '';
    if (!ranked) {
      c.summaryText.textContent = 'Evidence and sources';
      S.FEATURES.forEach(function (f) { c.evidence.appendChild(evidenceBlock(p, f)); });
      c.fill.style.transform = 'scaleX(0)';
      return;
    }
    c.rank.textContent = ''; c.rank.appendChild(el('span', 'vh', 'Rank ')); c.rank.appendChild(document.createTextNode('#' + n));
    var pct = Math.round(r.score * 100);
    c.pct.textContent = pct + '%';
    c.fill.style.transform = 'scaleX(' + r.score + ')';
    if (move) {
      var f1 = el('span', 'flag ' + (move > 0 ? 'up' : 'down')); f1.appendChild(icon(move > 0 ? 'i-up' : 'i-down'));
      f1.appendChild(document.createTextNode((move > 0 ? 'Up ' : 'Down ') + Math.abs(move))); c.flags.appendChild(f1);
    }
    if (tied) c.flags.appendChild(el('span', 'flag tie', 'Tied score'));

    var total = r.parts.length, known = r.parts.filter(function (x) { return x.known; }).length;
    c.known.classList.toggle('none', known === 0);
    c.known.textContent = known === 0
      ? 'Nothing you asked about is recorded for this place. ' + pct + '% is the neutral placeholder, not evidence of a fit.'
      : known === total ? (total === 1 ? 'The one thing you asked about is recorded.' : 'All ' + total + ' things you asked about are recorded.')
        : known + ' of ' + total + ' things you asked about ' + (known === 1 ? 'is' : 'are') + ' recorded. Unknown ones count as neutral.';

    var groups = S.explain(r.parts), nudged = !!feedbackProfile;
    c.summaryText.textContent = 'Why: values, quotes and sources';
    STATES.forEach(function (st) {
      var list = groups[st[0]]; if (!list.length) return;
      var li = el('li', 'st-' + st[1]); li.appendChild(icon('i-' + st[1])); li.appendChild(el('strong', '', st[2]));
      var what = el('span', 'what');
      list.forEach(function (x) {
        what.appendChild(el('span', '', PRIO_LABEL[x.feature] + (x.known ? ': ' + valueText(x.feature, x.value, p) : '')));
        c.evidence.appendChild(evidenceBlock(p, x.feature, x, st, nudged));
      });
      li.appendChild(what); c.why.appendChild(li);
    });
    var rest = S.FEATURES.filter(function (f) { return !r.parts.some(function (x) { return x.feature === f; }); });
    if (rest.length) {
      c.evidence.appendChild(el('h4', '', 'Not part of your score'));
      rest.forEach(function (f) { c.evidence.appendChild(evidenceBlock(p, f)); });
    }
  }

  /* ---------- Notes above the ranking, all derived from the data ---------- */
  function notices(profile, active) {
    var host = $('notices'); host.textContent = '';
    function add(text) { var d = el('p', 'notice'); d.appendChild(icon('i-info')); d.appendChild(el('span', '', text)); host.appendChild(d); }
    active.forEach(function (f) {
      var sims = places.map(function (p) { return S.featureSim(f, profile.targets[f], p.vec[f]); });
      var known = sims.filter(function (s) { return s !== null; });
      var full = known.filter(function (s) { return s >= 0.99; }).length;
      var near = known.filter(function (s) { return s >= 0.5 && s < 0.99; }).length;
      var choice = '"' + answerLabel(f) + '"';
      if (!full) {
        add(PRIO_LABEL[f] + ': no place in this data fully matches ' + choice + '. ' + (near
          ? plural(near, 'place counts', 'places count') + ' as near.'
          : 'Places where it is unrecorded count as neutral, so they can rank above places recorded as something else.'));
      }
      if (known.length <= places.length / 2) {
        add(PRIO_LABEL[f] + ' is recorded for only ' + known.length + ' of ' + places.length + ' places. The rest count as a neutral 0.5 on it.');
      }
    });
  }

  function emptyState() {
    var host = $('notices'); host.textContent = '';
    var d = el('div', 'empty');
    var ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg');
    s.setAttribute('viewBox', '0 0 56 44'); s.setAttribute('aria-hidden', 'true');
    [['path', { d: 'M6 18h44c-1 14-10 22-22 22S7 32 6 18z', fill: '#1f3a22' }], ['ellipse', { cx: 28, cy: 18, rx: 22, ry: 6, fill: '#9dbd4f', stroke: '#1f3a22', 'stroke-width': 2 }], ['path', { d: 'M22 9c-3-3 3-5 0-8M33 9c-3-3 3-5 0-8', fill: 'none', stroke: '#3c6a27', 'stroke-width': 2, 'stroke-linecap': 'round' }]].forEach(function (x) {
      var n = document.createElementNS(ns, x[0]); Object.keys(x[1]).forEach(function (k) { n.setAttribute(k, x[1][k]); }); s.appendChild(n);
    });
    d.appendChild(s);
    d.appendChild(el('p', '', 'No preferences chosen yet, so places are shown in the order of the dataset. Pick any answer under "Your taste" to rank them.'));
    host.appendChild(d);
  }

  /* ---------- Render ---------- */
  function render(opts) {
    opts = opts || {};
    readQuiz();
    updateQuizState();
    var profile = feedbackProfile || S.quizToProfile(answers);
    var active = S.FEATURES.filter(function (f) { return profile.weights[f] > 0; });
    var host = $('results'), note = $('res-note');
    var results = active.length ? S.rank(profile, places) : places.map(function (p) { return { place: p, score: 0, parts: [] }; });

    // Remember focus and on-screen positions so reordering is easy to follow.
    var focused = document.activeElement;
    var anchorTop = opts.anchor ? opts.anchor.getBoundingClientRect().top : null;
    var before = {};
    if (built) places.forEach(function (p) { before[p.id] = cards[p.id].li.getBoundingClientRect().top; });
    else host.textContent = '';

    var ranks = {}, moved = 0;
    results.forEach(function (r, i) {
      var id = r.place.id, n = i + 1;
      var move = active.length && lastRanks ? lastRanks[id] - n : 0;
      if (move) moved++;
      var tied = active.length > 0 && results.some(function (o) { return o !== r && Math.abs(o.score - r.score) < 1e-9; });
      ranks[id] = n;
      if (!cards[id]) cards[id] = createCard(r.place);
      fillCard(cards[id], r, n, active.length ? profile : null, tied, move);
      if (host.children[i] !== cards[id].li) host.insertBefore(cards[id].li, host.children[i] || null);
    });
    host.classList.toggle('unranked', !active.length);

    $('res-h').textContent = active.length ? 'Your ranking' : 'All ' + places.length + ' places, not ranked yet';
    if (active.length) {
      note.textContent = 'Match = weighted similarity between your answers and each place (0-100%). It is not a prediction that you will like a place. Unknown fields count as neutral. The order among tied scores is not a preference.' + (feedbackProfile ? ' Weights adjusted by your thumbs this session.' : '');
      notices(profile, active);
    } else { note.textContent = ''; emptyState(); }

    if (focused && focused !== document.activeElement && document.contains(focused)) focused.focus({ preventScroll: true });
    if (opts.anchor) window.scrollBy({ top: opts.anchor.getBoundingClientRect().top - anchorTop, behavior: 'instant' });

    if (built && moved && !reduceMotion.matches) {
      places.forEach(function (p) {
        var li = cards[p.id].li, box = li.getBoundingClientRect(), dy = before[p.id] - box.top;
        if (Math.abs(dy) < 2 || box.bottom < 0 || box.top > window.innerHeight || !li.animate) return;
        var far = Math.abs(dy) > window.innerHeight;
        dy = Math.max(-180, Math.min(180, dy));
        li.animate([{ transform: 'translateY(' + dy + 'px)', opacity: far ? 0.3 : 1 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
      });
    }

    var wasRanked = !!lastRanks;
    lastRanks = active.length ? ranks : null;
    built = true;
    updateDock(active.length ? results : null, moved, wasRanked);
    return { results: active.length ? results : null, moved: moved, wasRanked: wasRanked };
  }

  function summary(state) {
    if (!state.results) return 'No preferences chosen. Places are not ranked.';
    var top = state.results[0];
    var ties = state.results.filter(function (r) { return Math.abs(r.score - top.score) < 1e-9; }).length - 1;
    return 'Top: ' + top.place.name + ', ' + Math.round(top.score * 100) + '% match' + (ties ? ', tied with ' + plural(ties, 'other') : '') + '.' +
      (state.wasRanked ? ' ' + (state.moved ? plural(state.moved, 'place') + ' moved.' : 'Order unchanged.') : '');
  }

  /* ---------- Thumbs ---------- */
  function showNudge(text, canClear) {
    $('nudge').hidden = !text; $('nudge-text').textContent = text; $('clear-nudges').hidden = !canClear;
  }

  function thumb(p, dir, button) {
    var profile = feedbackProfile || S.quizToProfile(answers);
    var next = S.applyFeedback(profile, p, dir);
    var changed = S.FEATURES.some(function (f) { return Math.abs((next.weights[f] || 0) - (profile.weights[f] || 0)) > 1e-9; });
    feedbackProfile = next; nudgeCount++;
    var state = render({ anchor: button });
    var label = 'Thumbs ' + dir + ' for ' + p.name + ': ';
    var effect = !changed ? 'no weights changed.' : state.moved ? 'weights nudged, ' + plural(state.moved, 'place') + ' moved.' : 'weights nudged, order unchanged.';
    showNudge(label + effect + ' ' + plural(nudgeCount, 'thumb') + ' this session. This only adjusts weights here; it is not learning.', true);
    announce(label + effect + ' ' + summary(state));
    flash(button, !changed ? 'No change' : state.moved ? 'Nudged' : 'Same order');
  }

  // Short confirmation next to the pressed button, where the user is looking.
  function flash(button, text) {
    var old = document.querySelector('.fb .flag'); if (old) old.remove();
    var f = el('span', 'flag tie', text); f.setAttribute('aria-hidden', 'true'); f.style.alignSelf = 'center';
    button.parentNode.appendChild(f);
  }

  function clearFlash() { var old = document.querySelector('.fb .flag'); if (old) old.remove(); }

  function answersChanged(message) {
    var had = !!feedbackProfile;
    feedbackProfile = null; nudgeCount = 0; clearFlash();
    var state = render();
    showNudge(had ? 'Your thumb nudges were cleared because ' + message + '.' : '', false);
    announce((had ? 'Thumb nudges cleared. ' : '') + summary(state));
  }

  /* ---------- Mobile dock ---------- */
  function inRanking() { return $('ranking').getBoundingClientRect().top < window.innerHeight * 0.55; }
  function dockButton() { var t = inRanking() ? 'Edit answers' : 'See ranking'; if ($('dock-btn').textContent !== t) $('dock-btn').textContent = t; }
  function updateDock(results, moved, wasRanked) {
    var k, v;
    if (results) {
      var ties = results.filter(function (r) { return Math.abs(r.score - results[0].score) < 1e-9; }).length - 1;
      k = 'Top now' + (ties ? ' (tied with ' + ties + ')' : '') + (wasRanked ? ' · ' + (moved ? moved + ' moved' : 'order unchanged') : '');
      v = Math.round(results[0].score * 100) + '% · ' + results[0].place.name;
    } else { k = 'Not ranked yet'; v = 'Answer any question'; }
    var dock = $('dock');
    if ($('dock-v').textContent && ($('dock-v').textContent !== v || $('dock-k').textContent !== k)) {
      dock.classList.remove('bump'); void dock.offsetWidth; dock.classList.add('bump');
    }
    $('dock-k').textContent = k; $('dock-v').textContent = v;
    dock.hidden = false; document.body.classList.add('has-dock');
    dockButton();
  }

  function jump() {
    if (inRanking()) {
      var target = lastInput || $('quiz-h');
      target.focus({ preventScroll: true });
      (lastInput ? lastInput.closest('fieldset') : $('quiz')).scrollIntoView({ behavior: behaviour(), block: lastInput ? 'center' : 'start' });
    } else {
      $('res-h').focus({ preventScroll: true });
      $('ranking').scrollIntoView({ behavior: behaviour(), block: 'start' });
    }
  }

  /* ---------- Start ---------- */
  function init(d) {
    data = d; places = d.places.map(function (p) { p.vec = S.vectorize(p); return p; });
    $('n-places').textContent = places.length;
    $('updated').textContent = d.meta.updated;
    var sl = $('sources'); sl.textContent = '';
    Object.keys(d.sources).forEach(function (k) {
      var li = el('li'), s = d.sources[k], node = el(s.url ? 'a' : 'span');
      node.appendChild(el('b', '', k)); node.appendChild(document.createTextNode(' ')); node.appendChild(el('span', '', s.label));
      if (s.url) { node.href = s.url; node.target = '_blank'; node.rel = 'noopener'; node.appendChild(el('span', 'vh', ', opens in a new tab')); }
      li.appendChild(node); sl.appendChild(li);
    });
    buildQuiz();
    var quiz = $('quiz');
    quiz.addEventListener('submit', function (e) { e.preventDefault(); });
    quiz.addEventListener('change', function (e) {
      lastInput = e.target;
      if (e.target.name === 'priority') {
        var on = document.querySelectorAll('input[name="priority"]:checked');
        if (on.length > 2) {
          e.target.checked = false;
          var msg = 'You can pick up to 2. Untick one before adding ' + PRIO_LABEL[e.target.value] + '.';
          prioMessage(msg); announce(msg);
          return;
        }
      }
      answersChanged('an answer changed');
    });
    $('reset').addEventListener('click', function () {
      quiz.querySelectorAll('input').forEach(function (i) { i.checked = i.value === 'any' && i.type === 'radio'; });
      lastInput = null; answersChanged('the answers were reset');
      announce('Answers reset. Places are not ranked.');
    });
    $('clear-nudges').addEventListener('click', function () {
      feedbackProfile = null; nudgeCount = 0; clearFlash();
      var state = render();
      showNudge('Thumb nudges cleared. The ranking uses only your answers.', false);
      $('res-h').focus({ preventScroll: true });
      announce('Thumb nudges cleared. ' + summary(state));
    });
    $('dock-btn').addEventListener('click', jump);
    var ticking = false;
    function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(function () { ticking = false; dockButton(); }); } }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);

    quiz.hidden = false;
    $('loading').hidden = true;
    $('results').removeAttribute('aria-busy');
    render();
    if (retried) $('quiz-h').focus();
    else if (location.hash === '#caveats' || location.hash === '#res-h') $(location.hash.slice(1)).scrollIntoView();
  }

  function load() {
    $('load-error').hidden = true;
    $('ranking').hidden = false;
    $('loading').hidden = false;
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = ctl && setTimeout(function () { ctl.abort(); }, 15000);
    fetch('data.json?v=3', ctl ? { signal: ctl.signal } : undefined)
      .then(function (r) { if (!r.ok) throw new Error('the server answered ' + r.status); return r.json(); })
      .then(function (d) { clearTimeout(timer); init(d); })
      .catch(function (e) {
        clearTimeout(timer);
        if (built) throw e;
        $('error-detail').textContent = 'Details: ' + (e.name === 'AbortError' ? 'the request timed out' : e.message);
        $('ranking').hidden = true;
        $('load-error').hidden = false;
        $('sources').textContent = '';
        $('sources').appendChild(el('li', '', 'The source list appears once the data loads.'));
      });
  }

  $('retry').addEventListener('click', function () { retried = true; load(); });
  load();
})();
