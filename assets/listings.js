/* The search page: filters over data/listings.json, in a grid or on a map. Everything is in the URL, so a search can
   be shared, and the community pages' links (town=, area=, hood=, min=, type= ...) and the search box (q=) land here. */
(function () {
  var AS = window.AS, F = document.getElementById('filters');
  var OUT = document.getElementById('results'), COUNT = document.getElementById('count'), MORE = document.getElementById('more');
  var MAP = document.getElementById('map'), PILLS = document.getElementById('pills');
  var ALL = [], PLACES = [], hits = [], shown = 0, PAGE = +(OUT && OUT.dataset.per) || 24, VIEW = 'grid';   // a place page sets its own (data-per, build.py PER)
  var MOREF = document.getElementById('moreF'), MOREB = document.getElementById('moreBtn'), MOREN = document.getElementById('moreN');
  // a town, area or community page (build.py page_place): no search bar until Filter search opens it here (Paul,
  // December 4: "keep it on the same page as well just open the search bar"; it was a link to the search page)
  var ADV = document.getElementById('fOpen');
  // its price ranges and types have addresses of their own (build.py place_subs, window.PLACE; Paul, December 4:
  // "it adjusts on the same page but it would create a url for that criteria"): b its address, t and h its own title and
  // heading, s each sub-page by its slug ({type} or {min, max}, with its title, heading and line), q the search page
  var PLACE = window.PLACE || null, PUSH = false;
  function pathSub() {       // the sub-page this address is (central-edmonton/townhouses/), or ''
    if (!PLACE) return '';
    var p = decodeURI(location.pathname);
    if (p.indexOf(PLACE.b) !== 0) return '';
    var k = p.slice(PLACE.b.length).replace(/\/$/, '');
    return PLACE.s[k] ? k : '';
  }
  var norm = function (s) { return String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9#]+/g, ' ').trim(); };

  // Style (Paul, November 30: the board's Building Style list, as far as the feed goes; ddf.py --fields): the feed's own
  // style (sy: build.py STYLE_CODES) or its storeys (st); a bungalow is also any home of one storey. 1 and 2 are the old
  // Storeys values (one storey; more than one), kept for old links
  var STYLE_W = { b: 'bungalow', rb: 'raised bungalow', hb: 'hillside bungalow', bl: 'bi-level', '15': '1½ storeys', '2s': '2 storeys',
    '25': '2½ storeys', '3s': '3+ storeys', lo: 'loft', pe: 'penthouse', ca: 'carriage', co: 'cottage', '1': 'bungalow', '2': 'more than one storey' };
  function styleOk(x, st) {
    var has = function (c) { return (',' + (x.sy || '') + ',').indexOf(',' + c + ',') >= 0; };
    if (st === 'b' || st === '1') return has('b') || has('rb') || has('hb') || (x.st && x.st < 1.5 && x.t !== 'condo');
    if (st === '15') return x.st === 1.5;
    if (st === '2s') return x.st === 2;
    if (st === '25') return x.st === 2.5;
    if (st === '3s') return (x.st || 0) >= 3;
    if (st === '2') return (x.st || 0) >= 1.5;
    return has(st);
  }
  // Property type: a type, or a kind within it (build.py TYPE_KINDS: sb), or luxury ($1M and up, any type)
  function typeOk(x, t) {
    if (t === 'luxury') return (x.p || 0) >= 1e6;
    if (/^(dc|mod|dup|tri|four)$/.test(t)) return x.sb === t;
    return x.t === t;
  }
  // Parking (Paul, November 30): every kind the feed names (build.py PARK_CODES: pk); any = a garage of any kind.
  // g is the older one-code field (a, d, u, g), for a build before pk; 2 was "double garage", which the feed can't say
  function parkOk(x, c) {
    var has = function (k) { return (',' + (x.pk || '') + ',').indexOf(',' + k + ',') >= 0 || (!x.pk && x.g === k); };
    if (c === 'any' || c === '2') return has('a') || has('d') || has('h') || has('o') || x.g === 'g';
    return has(c);
  }
  // the URL into the form (town= and area= from a community page's links become Where)
  var q;
  // a page of its own for one filter (listed-this-week/, featured-listings/: build.py, homepage.PRESETS): set here,
  // and left out of its address
  var PRESET = window.PRESET || {};
  function fromURL() {
    q = new URLSearchParams(location.search);
    Object.keys(PRESET).forEach(function (k) { if (!q.has(k)) q.set(k, PRESET[k]); });
    var sb = PLACE && PLACE.s[pathSub()];      // a price range's or type's own address
    if (sb) ['type', 'min', 'max'].forEach(function (k) { if (sb[k] && !q.has(k)) q.set(k, sb[k]); });
    if (q.get('town')) q.set('where', q.get('town') + (q.get('area') ? '|' + q.get('area') : ''));
  }
  fromURL();
  function setv(el, v) {
    if (el.type === 'checkbox') { el.checked = !!v && v !== '0'; return; }
    // a value the list doesn't offer (a listing page's year built, an old link's price): added, so the filter holds
    if (el.tagName === 'SELECT' && v && !Array.prototype.some.call(el.options, function (o) { return o.value === v; })) {
      var o = document.createElement('option'); o.value = v; o.textContent = el.name === 'bs' && { fp: 'Finished or partly finished', any: 'Has a basement' }[v] ? { fp: 'Finished or partly finished', any: 'Has a basement' }[v] : el.name === 'st' && STYLE_W[v] ? STYLE_W[v].charAt(0).toUpperCase() + STYLE_W[v].slice(1) : el.name === 'yb' ? v + ' or newer' : /^\d+$/.test(v) && +v >= 1000 ? '$' + (+v).toLocaleString('en-CA') : v;
      el.appendChild(o);
    }
    el.value = v;
  }
  Array.prototype.forEach.call(F.elements, function (el) { if (el.name && q.has(el.name)) setv(el, q.get(el.name)); });
  var sortSel = document.querySelector('select[name=sort]');
  if (q.get('sort')) sortSel.value = q.get('sort');
  if (q.get('view') === 'map') VIEW = 'map';

  function vals() {
    var v = {}; Array.prototype.forEach.call(F.elements, function (el) { if (el.name) v[el.name] = el.type === 'checkbox' ? (el.checked ? '1' : '') : (el.value || '').trim(); });
    v.sort = sortSel.value; return v;
  }
  // a place's name by its id (data/places.json i: town, town/area, town/community; build.py shorten), else by its address
  function placeName(kind, slug, town) {
    var p = PLACES.find(function (x) { return x.k === kind && x.i && (x.i === slug || x.i === (town || '') + '/' + slug || (!town && x.i.split('/').pop() === slug)); }) ||
            PLACES.find(function (x) { return x.u.indexOf('/' + slug + '/') >= 0 && (!kind || x.k === kind); });
    return p ? p.n : slug;
  }
  function pills(v) {
    var out = [];
    if (v.hood && !Q.dataset.place) out.push(['hood', placeName('Community', v.hood, v.where.split('|')[0])]);
    if (v.saved) out.push(['saved', 'Saved homes']);
    if (v.mine) out.push(['mine', 'Featured listings']);
    if (v.ours) out.push(['ours', 'Our brokerage’s listings']);
    if (v.towns) out.push(['towns', v.towns.split(',').map(function (t) { return placeName('Town', t); }).join(', ')]);
    if (PLACE) {       // a place page: what the type and price links (or the panel) set, each with its ×
      if (v.type) out.push(['type', (PLURAL[v.type] || v.type).charAt(0).toUpperCase() + (PLURAL[v.type] || v.type).slice(1)]);
      var lo = +v.min || 0, hi = +v.max || 0;
      if (lo || hi) out.push(['price', lo && hi ? k(lo) + '–' + k(hi) : hi ? 'Under ' + k(hi) : k(lo) + '+']);
    }
    // the Filters panel's, each as it reads there; their count on the Filters button
    var n = 0;
    MOREF.querySelectorAll('[name]').forEach(function (el) {
      if (!v[el.name] || /^(yb|ybto|q|where|type|min|max)$/.test(el.name)) return; n++;      // a place page's panel holds those too
      out.push([el.name, el.type === 'checkbox' ? el.parentNode.textContent.trim() : el.closest('label').querySelector('span').textContent + ': ' + el.options[el.selectedIndex].text]);
    });
    if (v.yb || v.ybto) { n++; out.push(['yb', 'Year built: ' + ybText(v)]); }
    if (MOREN) { MOREN.hidden = !n; MOREN.textContent = n; }     // a place page has no Filters button (Filter search instead)
    PILLS.innerHTML = out.map(function (p) { return '<button type="button" data-clear="' + p[0] + '">' + AS.esc(p[1]) + '</button>'; }).join('');
  }
  // the address of a search (Paul, November 30: readable, every filter its own &-separated name): Where as town= and
  // area=, in the form's own order; skip leaves out what the page itself is (PRESET)
  var TITLE0 = document.title;
  function addr(v, skip) {
    var p = new URLSearchParams();
    Object.keys(v).forEach(function (k) {
      if (!v[k] || (k === 'sort' && v[k] === 'new') || (skip && PRESET[k] === v[k]) || (k === 'q' && isPlace(v[k]))) return;
      if (k === 'where') { var w = v[k].split('|'); p.set('town', w[0]); if (w[1]) p.set('area', w[1]); } else p.set(k, v[k]);
    });
    if (VIEW === 'map' && !(skip && PRESET.view === 'map')) p.set('view', 'map');
    return p;
  }
  // a place page's address for what's set: its type's or price range's own page when there is one (a type first; the
  // price then stays min= and max=), the rest after ?; another place picked in the search box is a search page address
  var SUFFIX = TITLE0.indexOf(' | ') >= 0 ? ' | ' + TITLE0.split(' | ').pop() : '';
  function placeURL(v, p) {
    if ((v.where || '') !== (PRESET.where || '') || (v.hood || '') !== (PRESET.hood || '')) {
      var ap = addr(v, false); return PLACE.q + (ap.toString() ? '?' + ap : '');
    }
    var slug = '', k;
    for (k in PLACE.s) if (v.type && PLACE.s[k].type === v.type) slug = k;
    if (slug) p.delete('type');
    else if (v.min || v.max) {
      for (k in PLACE.s) if (!PLACE.s[k].type && String(PLACE.s[k].min || '') === (v.min || '') && String(PLACE.s[k].max || '') === (v.max || '')) slug = k;
      if (slug) { p.delete('min'); p.delete('max'); }
    }
    var sb = PLACE.s[slug], H = document.getElementById('placeH1'), L = document.getElementById('subLine');
    if (H) H.textContent = sb ? sb.h : PLACE.h;
    if (L) { L.textContent = sb ? sb.l : ''; L.hidden = !sb; }
    document.title = (sb ? sb.t : PLACE.t) + SUFFIX;
    return PLACE.b + (slug ? slug + '/' : '') + (p.toString() ? '?' + p : '');
  }
  function run() {
    var v = vals();
    var p = addr(v, true);
    var url = PLACE ? placeURL(v, p) : location.pathname + (p.toString() ? '?' + p : '');
    if (url !== location.pathname + location.search) history[PUSH ? 'pushState' : 'replaceState'](null, '', url);
    if (ADV && ADV.tagName === 'A') { var ap = addr(v, false); ADV.href = ADV.getAttribute('href').split('?')[0] + (ap.toString() ? '?' + ap : ''); }
    // the search page's tab, history and bookmarks say what the search is (not a page of its own: those keep their titles)
    if (!window.PRESET) document.title = (p.toString() ? title(v) : TITLE0.split(' | ')[0]) + (TITLE0.indexOf(' | ') >= 0 ? ' | ' + TITLE0.split(' | ').pop() : '');
    var w = v.where.split('|'), town = w[0], area = w[1] || '';
    var words = (isPlace(v.q) ? '' : norm(v.q)).split(' ').filter(Boolean), lo = +v.min || 0, hi = +v.max || 0, beds = +v.beds || 0, baths = +v.baths || 0;
    hits = ALL.filter(function (x) {
      if (town && x.ts !== town) return false;
      if (v.towns && v.towns.split(',').indexOf(x.ts) < 0) return false;
      if (area && x.q !== area) return false;
      if (v.hood && x.hs !== v.hood) return false;
      if (v.mine && !x.me) return false;
      if (v.saved && !AS.isSaved(x.m)) return false;      // saved=1: the homes saved in this browser (cards.js)
      if (v.ours && !x.ob) return false;
      if (v.new && x.d > +v.new) return false;
      if (v.type && !typeOk(x, v.type)) return false;
      if (lo && (x.p || 0) < lo) return false;
      if (hi && (x.p || 0) > hi) return false;
      if (beds && (x.b || 0) < beds) return false;
      if (baths && (x.ba || 0) < baths) return false;
      // Filters (build.py filters_of): a home whose detail isn't known doesn't match a filter on it
      if (v.smin && !((x.s || 0) >= +v.smin)) return false;
      if (v.smax && !(x.s && x.s <= +v.smax)) return false;
      if (v.yb && !((x.yb || 0) >= +v.yb)) return false;
      if (v.ybto && !(x.yb && x.yb <= +v.ybto)) return false;
      if (v.st && !styleOk(x, v.st)) return false;
      if (v.gar && !parkOk(x, v.gar)) return false;
      if (v.wv && (',' + (x.wv || '') + ',').indexOf(',' + v.wv + ',') < 0) return false;    // waterfront and views (build.py water_of)
      // Basement (Paul, November 30): finished, partly finished, unfinished (build.py filters_of: f, p, u; n none).
      // fp and any are the older choices, kept for old links
      if (/^[fpu]$/.test(v.bs) && x.bs !== v.bs) return false;
      if (v.bs === 'fp' && x.bs !== 'f' && x.bs !== 'p') return false;
      if (v.bs === 'any' && (!x.bs || x.bs === 'n')) return false;
      if (v.la && !((x.la || 0) >= +v.la)) return false;
      if (v.cf && !(x.cf && x.cf <= +v.cf)) return false;
      if (v.ac && !x.ac) return false;
      if (v.fp && !x.fp) return false;
      if (v.cut && !x.rd) return false;      // Price reduced: rd (run.py track_prices); cu is the photo's crop
      if (words.length) { var hay = norm([x.a, x.h, x.c, x.m].join(' ')); for (var i = 0; i < words.length; i++) if (hay.indexOf(words[i]) < 0) return false; }
      return true;
    });
    var s = v.sort;
    hits.sort(s === 'lo' ? function (a, b) { return (a.p || 0) - (b.p || 0); } :
              s === 'hi' ? function (a, b) { return (b.p || 0) - (a.p || 0); } :
              s === 'big' ? function (a, b) { return (b.s || 0) - (a.s || 0); } :
              PRESET.mine ? function (a, b) { return (b.me || 0) - (a.me || 0) || (b.at || 0) - (a.at || 0); } :
              function (a, b) { return (b.at || 0) - (a.at || 0) || a.d - b.d; });   // newest first, to the minute
    COUNT.textContent = v.saved ? (hits.length ? hits.length.toLocaleString('en-CA') + (hits.length === 1 ? ' saved home' : ' saved homes') + ' still for sale'
      : 'No saved homes yet. Tap the heart on any home to save it here.') : hits.length.toLocaleString('en-CA') + (hits.length === 1 ? ' home' : ' homes') + ' for sale';
    if (DONE) DONE.textContent = 'Show ' + hits.length.toLocaleString('en-CA') + (hits.length === 1 ? ' home' : ' homes');
    // a place page's price tiles show which range is on (build.py price_links)
    TILES.forEach(function (a) { var on = (a.dataset.min || '') === (v.min || '') && (a.dataset.max || '') === (v.max || ''); a.classList.toggle('on', on); a.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    TYPES.forEach(function (a) { var on = a.dataset.type === v.type; a.classList.toggle('on', on); a.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    pills(v);
    shown = 0; OUT.innerHTML = '';
    if (VIEW === 'map') { MAP.hidden = false; AS.map(MAP, hits); } else { MAP.hidden = true; }
    draw();
  }
  function draw() {
    OUT.insertAdjacentHTML('beforeend', hits.slice(shown, shown + PAGE).map(AS.card).join(''));
    shown = Math.min(hits.length, shown + PAGE);
    MORE.hidden = shown >= hits.length;
  }

  // Back and Forward between a place page's ranges and types: the form again from the address, nothing new in history
  addEventListener('popstate', function () {
    if (!PLACE) return;
    fromURL();
    Array.prototype.forEach.call(F.elements, function (el) { if (el.name && el.name !== 'sort') setv(el, q.has(el.name) ? q.get(el.name) : ''); });
    sortSel.value = q.get('sort') || 'new'; VIEW = q.get('view') === 'map' ? 'map' : 'grid';
    document.querySelectorAll('[data-view]').forEach(function (x) { x.classList.toggle('on', x.dataset.view === VIEW); });
    if (Q.dataset.place) { delete Q.dataset.place; Q.value = ''; }
    ybSync(); boxPlace(); if (ALL.length) run();
  });
  function go() { PUSH = true; try { run(); } finally { PUSH = false; } }     // a click that is a new address (history)
  var t;
  F.addEventListener('input', function (e) { clearTimeout(t); t = setTimeout(run, e.target.name === 'q' ? 220 : 0); });
  F.addEventListener('change', run);
  F.addEventListener('submit', function (e) { e.preventDefault(); run(); });
  sortSel.addEventListener('change', run);
  MORE.addEventListener('click', draw);
  PILLS.addEventListener('click', function (e) {
    var k = e.target.getAttribute('data-clear'); if (!k) return;
    if (k === 'price') { setv(F.elements.min, ''); setv(F.elements.max, ''); go(); return; }
    setv(F.elements[k], ''); if (k === 'yb') { setv(F.elements.ybto, ''); ybSync(); }
    if (PLACE) go(); else run();
  });
  document.querySelectorAll('[data-view]').forEach(function (b) {
    b.classList.toggle('on', b.dataset.view === VIEW);
    b.addEventListener('click', function () {
      VIEW = b.dataset.view;
      document.querySelectorAll('[data-view]').forEach(function (x) { x.classList.toggle('on', x === b); });
      run();
    });
  });
  // ---- Filters: more ways to narrow the search, in a panel under the bar
  // (Paul, November 30: "move the filters button beside the save search button ... that button will open the filter
  // menu so it stays clean"): a panel from the right on a computer, a sheet from the bottom on a phone, its Show
  // button counting the homes as you go
  var DIM = document.getElementById('moreDim'), MOREX = document.getElementById('moreX'), DONE = document.getElementById('moreDone');
  function moreOpen(o) {
    MOREF.hidden = DIM.hidden = !o; document.documentElement.classList.toggle('mf-on', o);
    var by = MOREB || (ADV && ADV.tagName === 'BUTTON' ? ADV : null);     // a place page's Filter search opens it
    if (by) { by.setAttribute('aria-expanded', o ? 'true' : 'false'); if (!o) by.focus({ preventScroll: true }); }
    if (o) MOREX.focus(); else ybOpen(false);
  }
  if (MOREB) MOREB.addEventListener('click', function () { moreOpen(MOREF.hidden); });
  DONE.addEventListener('click', function () { moreOpen(false); });
  MOREX.addEventListener('click', function () { moreOpen(false); });
  DIM.addEventListener('click', function () { moreOpen(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !MOREF.hidden) { if (!YBP.hidden) ybOpen(false); else moreOpen(false); } });
  document.getElementById('moreClear').addEventListener('click', function () {
    MOREF.querySelectorAll('[name]').forEach(function (el) { if (!/^(q|where)$/.test(el.name)) setv(el, ''); });    // the place stays
    ybSync(); if (PLACE) go(); else run();
  });

  // ---- Year built, From and To in one box that opens a small window (Paul, November 30: "one drop down box that opens a
  // mini window to input it ... we might do this to other types"): yb from, ybto to, either alone
  var YBB = document.getElementById('ybB'), YBP = document.getElementById('ybP'), YBF = document.getElementById('ybFrom'), YBT = document.getElementById('ybTo');
  function ybText(v) {
    var a = +v.yb || 0, b = +v.ybto || 0;
    return a && b ? (a === b ? String(a) : a + '–' + b) : a ? a + ' or newer' : b ? (b === 1979 ? 'Before 1980' : b + ' or older') : 'Any';
  }
  function ybSync() {
    var v = { yb: F.elements.yb.value, ybto: F.elements.ybto.value };
    document.getElementById('ybV').textContent = ybText(v); YBF.value = v.yb; YBT.value = v.ybto;
    YBP.querySelectorAll('[data-yb]').forEach(function (b) { b.classList.toggle('on', b.dataset.yb === (v.yb || '') + ',' + (v.ybto || '')); });
  }
  function ybOpen(o) { YBP.hidden = !o; YBB.setAttribute('aria-expanded', o ? 'true' : 'false'); if (o) YBF.focus(); }
  var yr = function (t) { t = String(t || '').replace(/\D/g, ''); return t.length === 4 && +t >= 1800 && +t <= 2100 ? t : ''; };
  YBB.addEventListener('click', function () { ybOpen(YBP.hidden); });
  [YBF, YBT].forEach(function (inp) {
    inp.addEventListener('input', function () {       // a whole year only (1, 19, 199 wait for the fourth digit)
      F.elements.yb.value = yr(YBF.value); F.elements.ybto.value = yr(YBT.value);
      document.getElementById('ybV').textContent = ybText({ yb: F.elements.yb.value, ybto: F.elements.ybto.value });
    });
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); ybOpen(false); run(); } });
  });
  YBP.addEventListener('click', function (e) {
    var b = e.target.closest('[data-yb]');
    if (b) { var p = b.dataset.yb.split(','); setv(F.elements.yb, p[0]); setv(F.elements.ybto, p[1]); ybSync(); run(); }
  });
  document.getElementById('ybClear').addEventListener('click', function () { setv(F.elements.yb, ''); setv(F.elements.ybto, ''); ybSync(); run(); });
  document.getElementById('ybDone').addEventListener('click', function () { ybOpen(false); run(); });
  document.addEventListener('click', function (e) { if (!YBP.hidden && !document.getElementById('ybR').contains(e.target)) ybOpen(false); });
  ybSync();

  // ---- Save search (Paul, November 12): the visitor's name, email and how often, with a title made from the search;
  // it goes to the agent as a listing alert sign-up (site.js lead forms), the search's own link with it
  var SS = document.getElementById('ss'), SF = SS.querySelector('form'), SN = document.getElementById('ssName');
  var PLURAL = { dc: 'detached condos', mod: 'modular homes', dup: 'duplexes', tri: 'triplexes', four: 'fourplexes', house: 'houses', condo: 'apartments', townhouse: 'townhouses', duplex: 'duplexes', luxury: 'luxury homes', mobile: 'mobile homes', acreage: 'acreages', land: 'lots', commercial: 'commercial properties' };
  var k = function (n) { return n >= 1e6 ? '$' + (n / 1e6).toFixed(n % 1e6 ? 1 : 0).replace(/\.0$/, '') + 'M' : '$' + Math.round(n / 1000) + 'K'; };
  function where(v) {
    var pl = placeOf(v);
    if (pl) return label(pl);
    if (v.hood) return placeName('Community', v.hood, v.where.split('|')[0]);
    if (v.where) { var w = v.where.split('|'); return w[1] ? placeName('Area', w[1], w[0]) : placeName('Town', w[0]); }
    if (v.towns) return v.towns.split(',').map(function (t) { return placeName('Town', t); }).join(' and ');
    if (v.q) return v.q;
    return '';
  }
  function title(v) {
    var t = (v.beds ? v.beds + '+ bed ' : '') + (v.wv === 'lk' ? 'lakefront ' : v.wv === 'wf' ? 'waterfront ' : '') + (v.st && STYLE_W[v.st] ? STYLE_W[v.st].replace(/ storeys$/, '-storey').replace('more than one storey', 'multi-storey') + ' ' : '') +
            (v.type ? PLURAL[v.type] || 'homes' : 'homes'), w = where(v);
    if (w) t += ' in ' + w;
    if (v.saved) t = 'Saved ' + t;
    var lo = +v.min || 0, hi = +v.max || 0;
    if (lo && hi) t += ', ' + k(lo) + '–' + k(hi); else if (hi) t += ' under ' + k(hi); else if (lo) t += ' over ' + k(lo);
    var x = [];
    if (v.gar) x.push({ a: 'attached garage', d: 'detached garage', h: 'heated garage', o: 'oversize garage', u: 'underground parking', c: 'carport',
                        p: 'parking pad', rv: 'RV parking', s: 'a parking stall' }[v.gar] || 'garage');
    if (v.bs) x.push({ f: 'finished basement', p: 'partly finished basement', u: 'unfinished basement', fp: 'finished basement', any: 'a basement' }[v.bs] || 'a basement');
    if (v.ac) x.push('A/C');
    if (v.cut) x.push('a price reduction');
    if (v.wv && !/^(lk|wf)$/.test(v.wv)) x.push({ lp: 'lake access', lv: 'a lake view', rl: 'a ravine lot', vw: 'a valley or ravine view', cv: 'a city view' }[v.wv] || 'a view');
    if (v.la) x.push(v.la + '+ acres');
    if (x.length) t += ' with ' + x.slice(0, 2).join(' and ');
    if (v.yb || v.ybto) t += ', built ' + ybText(v).replace('Before', 'before');
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  function summary() {
    var v = vals(), out = [hits.length.toLocaleString('en-CA') + (hits.length === 1 ? ' home matches' : ' homes match') + ' now'];
    PILLS.querySelectorAll('button').forEach(function (b) { out.push(b.textContent); });
    return out.join(' · ');
  }
  function fill() {
    var v = vals(), f = SF.querySelector('input[name=frequency]:checked');
    document.getElementById('ssMsg').value = ['Saved search: ' + (SN.value.trim() || title(v)), 'Emails: ' + (f ? f.value : 'Instantly'),
      'Search: ' + summary(), 'Link: ' + location.href].join('\n');
  }
  // its words: Save search's, or Get alerts' when a place page's Get alerts opened it (the same registration)
  var SSW = { k: SF.querySelector('.kicker'), h: document.getElementById('ssT'), b: SF.querySelector('button[type=submit]') };
  var SS0 = { k: SSW.k.textContent, h: SSW.h.textContent, b: SSW.b.textContent };
  function ssOpen(o, alerts) {
    if (o) {
      var pl = alerts && where(vals());
      SSW.k.textContent = alerts ? 'Get alerts' : SS0.k;
      SSW.h.textContent = alerts && pl ? 'New ' + pl + ' listings by email' : SS0.h;
      SSW.b.textContent = alerts ? 'Get alerts' : SS0.b;
    }
    SS.hidden = !o; document.documentElement.classList.toggle('ss-on', o);
    if (o) { SN.value = title(vals()); document.getElementById('ssSum').textContent = summary(); fill(); setTimeout(function () { SN.focus(); SN.select(); }, 30); }
  }
  var SAVEB = document.getElementById('saveS');      // the search page's; a place page has Get alerts there instead
  if (SAVEB) SAVEB.addEventListener('click', function () { ssOpen(true); });
  // a place page's Get alerts (build.py page_place, data-alerts): the same registration, set to this place
  document.querySelectorAll('[data-alerts]').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); ssOpen(true, true); }); });
  document.getElementById('ssX').addEventListener('click', function () { ssOpen(false); });
  SS.addEventListener('click', function (e) { if (e.target === SS) ssOpen(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !SS.hidden) ssOpen(false); });
  SF.addEventListener('input', fill); SF.addEventListener('change', fill);
  SF.addEventListener('submit', fill, true);   // before site.js sends it
  SF.addEventListener('sent', function () { setTimeout(function () { ssOpen(false); SF.querySelector('.form-msg').textContent = ''; }, 2600); });

  // a place page's price tiles (build.py price_links; Paul, November 26: "it remains on the same page"): a click puts
  // the range in the price boxes and shows this page's homes in it here, never a trip to the search page
  var TILES = Array.prototype.slice.call(document.querySelectorAll('.pls .pl[data-min]'));
  // What's for sale's types (build.py donut, December 4): the same, this place's homes of that type here, at the
  // type's own address; the type that's on, clicked again, goes back to every type
  var TYPES = Array.prototype.slice.call(document.querySelectorAll('.mk-k a[data-type]'));
  var own = function (e) { return !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button); };   // not a new tab
  function toFind() {
    var to = document.getElementById('find') || OUT;
    to.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  }
  TILES.forEach(function (a) {
    a.addEventListener('click', function (e) {
      if (!own(e)) return;
      e.preventDefault();
      setv(F.elements.min, a.dataset.min || ''); setv(F.elements.max, a.dataset.max || '');
      if (ALL.length) go();
      toFind();
    });
  });
  TYPES.forEach(function (a) {
    a.addEventListener('click', function (e) {
      if (!own(e)) return;
      e.preventDefault();
      setv(F.elements.type, F.elements.type.value === a.dataset.type ? '' : a.dataset.type);
      if (ALL.length) go();
      toFind();
    });
  });
  // Filter search (a place page): the Filters side panel, every filter in it (build.py page_place)
  if (ADV && ADV.tagName === 'BUTTON') ADV.addEventListener('click', function () { moreOpen(MOREF.hidden); });

  // ---- the search box is also Where (Paul, November 30: "remove the where and put central edmonton into the search box"):
  // typing offers towns, areas and communities; picking one sets the place (where=, hood=) and leaves its name in the
  // box; changing the words lets the place go and they search addresses, communities and MLS® numbers as before
  var Q = F.elements.q, QL = document.getElementById('qList'), QX = [], QS = -1;
  function label(p) {        // a name two places share says where it is: "Downtown, St. Albert"
    return PLACES.filter(function (x) { return x.n === p.n; }).length > 1 && p.s ? p.n + ', ' + p.s : p.n;
  }
  function isPlace(t) { return !!Q.dataset.place && norm(t) === norm(Q.dataset.place); }
  function placeOf(v) {      // the place set now, as {n, ...} from data/places.json
    var w = (v.where || '').split('|');
    if (v.hood) return PLACES.find(function (x) { return x.k === 'Community' && x.i === w[0] + '/' + v.hood; });
    if (w[1]) return PLACES.find(function (x) { return x.k === 'Area' && x.i === w[0] + '/' + w[1]; });
    if (w[0]) return PLACES.find(function (x) { return x.k === 'Town' && x.i === w[0]; });
  }
  function boxPlace() {      // arriving with a place (a link, Filter search): its name in the box
    if (F.hidden || (Q.value && !isPlace(Q.value))) return;
    var p = placeOf(vals());
    if (p) { Q.value = label(p); Q.dataset.place = label(p); } else if (isPlace(Q.value)) { Q.value = ''; delete Q.dataset.place; }
  }
  function qShow(xs) {
    QX = xs; QS = -1;
    QL.innerHTML = xs.map(function (p, i) {
      // the name in full, where it is under it; no count (Paul, November 30: "things are being cut off")
      return '<a href="' + p.u + '" data-i="' + i + '" role="option"><span class="k">' + AS.esc(p.k) + '</span><span class="nm"><b>' + AS.esc(p.n) + '</b>' +
        (p.s && p.s !== 'Alberta' ? '<small>' + AS.esc(p.s) + '</small>' : '') + '</span></a>';
    }).join('');
    QL.classList.toggle('on', xs.length > 0); Q.setAttribute('aria-expanded', xs.length ? 'true' : 'false');
  }
  function qPick(p) {
    var i = (p.i || '').split('/');
    setv(F.elements.where, p.k === 'Area' ? i[0] + '|' + i[1] : i[0]);
    setv(F.elements.hood, p.k === 'Community' ? i[1] : '');
    Q.value = label(p); Q.dataset.place = label(p); qShow([]); run();
  }
  Q.addEventListener('input', function () {
    if (Q.dataset.place && !isPlace(Q.value)) {     // the words changed: the place goes with them
      delete Q.dataset.place; setv(F.elements.where, PRESET.where || ''); setv(F.elements.hood, PRESET.hood || '');
    }
    var t = norm(Q.value);
    if (t.length < 2 || isPlace(Q.value)) return qShow([]);
    qShow(PLACES.filter(function (p) { var n = norm(p.n); return n.indexOf(t) === 0 || n.indexOf(' ' + t) >= 0; })
      .sort(function (a, b) { return (norm(b.n).indexOf(t) === 0) - (norm(a.n).indexOf(t) === 0) || (b.c || 0) - (a.c || 0); }).slice(0, 6));
  });
  Q.addEventListener('keydown', function (e) {
    if (!QX.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); QS = (QS + (e.key === 'ArrowDown' ? 1 : -1) + QX.length) % QX.length;
      QL.querySelectorAll('a').forEach(function (a, i) { a.classList.toggle('sel', i === QS); });
    } else if (e.key === 'Enter' && (QS >= 0 || QX.length === 1 || norm(QX[0].n) === norm(Q.value))) { e.preventDefault(); qPick(QX[Math.max(0, QS)]); }
    else if (e.key === 'Escape') qShow([]);
  });
  QL.addEventListener('mousedown', function (e) { e.preventDefault(); });      // keep the box's focus while picking
  QL.addEventListener('click', function (e) { var a = e.target.closest('a[data-i]'); if (!a) return; e.preventDefault(); qPick(QX[+a.dataset.i]); });
  Q.addEventListener('blur', function () { setTimeout(function () { qShow([]); }, 120); });

  // a place page's sidebar starts level with the first row of price links (Paul, November 30), below their heading,
  // whatever its height at this width; when they aren't the first block, or there are none, level with the first block
  function sideAlign() {
    var s = document.querySelector('.place-side'), t = document.querySelector('.place-col .pls');
    var first = document.querySelector('.place-col .place-top > :first-child');
    if (t && first && !first.contains(t)) t = null;      // something comes first (Edmonton's areas): level with that instead
    if (!s) return;
    s.style.marginTop = '';
    if (!t || innerWidth <= 960) return;
    s.style.marginTop = Math.max(0, Math.round(t.getBoundingClientRect().top - s.getBoundingClientRect().top)) + 'px';
  }
  sideAlign();
  var sideT; addEventListener('resize', function () { clearTimeout(sideT); sideT = setTimeout(sideAlign, 120); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(sideAlign);

  Promise.all([AS.data('listings'), AS.data('places').catch(function () { return []; })])
    .then(function (r) { ALL = r[0]; PLACES = r[1]; boxPlace(); run(); })
    .catch(function () { COUNT.textContent = "Listings couldn't load. Please refresh the page."; });
})();
