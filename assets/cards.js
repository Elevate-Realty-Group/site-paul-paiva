/* Shared by the pages: a listing card from a data/listings.json row (the same markup build.py card() writes: change
   both), the data files (fetched once), and the map (Leaflet 1.9.4 and OpenStreetMap tiles, loaded only when a map
   is asked for). Row keys (build.py compact()): m mls, p price, b beds, ba baths (bh of them half), s sqft, t type, c town, h community,
   a address, y/x lat/lng, ph photo, d days listed, o listing office, ts town slug, hs community slug, q area, r
   REALTOR.ca number, me the agent's own, ob the brokerage's, cu how far a banded photo is cut (build.py cut_bands). */
(function () {
  var ROOT = document.body.dataset.root;
  var TYPES = { house: 'House', condo: 'Apartment', townhouse: 'Townhouse', duplex: 'Duplex', mobile: 'Mobile home', acreage: 'Acreage', land: 'Lot / land', commercial: 'Commercial' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  // a dash between the house number and a numbered street, as shown (build.py addr_show: change both)
  function addrShow(a) { return String(a || '').replace(/^((?:#\s*\S+\s+)?\d+[A-Za-z]?)\s+(?=\d)/, '$1 - '); }
  function money(v) { return v == null ? '' : '$' + Math.round(v).toLocaleString('en-CA'); }
  function short(v) { return !v ? '' : v >= 1e6 ? '$' + (v / 1e6).toFixed(2).replace(/\.?0+$/, '') + 'M' : '$' + Math.round(v / 1000) + 'K'; }
  // beds, baths and size: [icon, value, short unit, strip label] (build.py spec_items(): change both)
  function items(x) {
    var out = [];
    if (x.b != null && x.t !== 'land' && x.t !== 'commercial') out.push(['bed', String(x.b), ' bd', 'Beds']);
    if (x.ba) out.push(['bath', x.bh ? (x.ba - x.bh) + '.' + x.bh : String(x.ba), ' ba', 'Baths']);    // full.half (build.py bath_text)
    if (x.s) out.push(['size', x.s.toLocaleString('en-CA'), ' sq ft', 'Sq ft']);
    return out;
  }
  function specs(x) {
    return items(x).map(function (i) { return '<span><i class="ic ic-' + i[0] + '"></i>' + esc(i[1]) + i[2] + '</span>'; }).join('');
  }
  // a listing's own page (build.py listing_path: change both): listing/<address and town>-<mls>/, or the type and
  // community when the listing hides its address; the viewer listing/?mls= on a build without them (body data-lpages)
  function lslug(t) { return String(t || '').normalize('NFKD').replace(/[^\x00-\x7f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); }
  function lurl(x) {
    if (document.body.dataset.lpages !== '1') return ROOT + 'listing/?mls=' + encodeURIComponent(x.m);
    return ROOT + 'listing/' + lslug(x.a ? x.a + ' ' + x.c : (TYPES[x.t] || 'Home') + ' ' + (x.h && x.h !== x.c ? x.h : '') + ' ' + x.c) + '-' + lslug(x.m) + '/';
  }
  // the card's look, the agent's pick (body data-cards; build.py card(): change both): classic, clean, photo, float
  var STYLE = document.body.dataset.cards || 'classic';
  function card(x) {
    var img = x.ph ? '<img src="' + esc(x.ph) + '" alt="' + esc(TYPES[x.t] + ' at ' + (x.a || x.h)) + '" loading="lazy" width="600" height="400"' + (x.cu ? ' style="--cut:' + x.cu + '%"' : '') + '>'
                   : '<span class="nophoto">Photos coming soon</span>';
    var tag = x.me ? '<span class="tag mine">Featured listing</span>' : x.d <= 7 ? '<span class="tag new">New</span>' :
              x.rd ? '<span class="tag cut">Price reduced</span>' : '<span class="tag active">Active</span>';   // rd: a reduction the daily build saw
    var rca = x.r ? '<a class="rca" href="https://www.realtor.ca/real-estate/' + esc(x.r) + '" target="_blank" rel="noopener" title="See it on REALTOR.ca">Powered by <b>REALTOR.ca</b></a>' : '';
    var pr = money(x.p), ad = '<span class="card-ad">' + esc(addrShow(x.a) || TYPES[x.t]) + '</span>',
        ar = '<span class="card-ar">' + esc(x.h) + (x.h !== x.c ? ' · ' + esc(x.c) : '') + '</span>', it = items(x), inner;
    if (STYLE === 'clean') inner = '<span class="card-ph">' + img + tag + '</span><span class="card-bd"><span class="card-pv">' + pr + '</span><span class="card-sl">' +
      it.map(function (i) { return esc(i[1]) + i[2]; }).join(' · ') + '</span>' + ad + ar + '</span>';
    else if (STYLE === 'photo') inner = '<span class="card-ph">' + img + tag + '<span class="card-ov"><span class="card-pv">' + pr + '</span>' + ad + ar + '</span></span><span class="card-sp">' + specs(x) + '</span>';
    else if (STYLE === 'float') inner = '<span class="card-ph">' + img + tag + '</span><span class="card-bd"><span class="card-pv">' + pr + '</span>' + ad + ar +
      (it.length ? '<span class="card-st">' + it.map(function (i) { return '<span><b>' + esc(i[1]) + '</b><small>' + i[3] + '</small></span>'; }).join('') + '</span>' : '') + '</span>';
    else inner = '<span class="card-ph">' + img + tag + '<span class="card-pr">' + pr + '</span></span><span class="card-bd">' + ad + ar + '<span class="card-sp">' + specs(x) + '</span></span>';
    return '<article class="card' + (STYLE === 'classic' ? '' : ' card-' + STYLE) + '">' + saveBtn(x.m) + '<a class="card-a" href="' + lurl(x) + '">' + inner + '</a>' +
      '<p class="card-ct"><span>MLS® ' + esc(x.m) + ' · Courtesy of ' + esc(x.o) + '</span>' + rca + '</p></article>';
  }
  // Saved homes (Paul, December 3, after comparing with elevaterealtygroup.ca: "save"): MLS numbers kept in this browser
  // (no account, nothing sent), a heart on every card and on the listing page, the header's Saved link with the count,
  // and the search page's saved=1 (listings.js). Never fatal: a browser that blocks storage simply keeps nothing.
  var SKEY = 'as.saved.v1';
  function saved() { try { var a = JSON.parse(localStorage.getItem(SKEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function isSaved(m) { return saved().indexOf(String(m)) >= 0; }
  function saveBtn(m) {
    var on = isSaved(m);
    return '<button type="button" class="save" data-save="' + esc(m) + '" aria-pressed="' + on + '" aria-label="' + (on ? 'Saved' : 'Save this home') + '" title="' + (on ? 'Saved' : 'Save this home') + '"><i class="ic ic-heart"></i></button>';
  }
  function savePaint() {
    var list = saved();
    document.querySelectorAll('[data-save]').forEach(function (b) {
      var on = list.indexOf(b.getAttribute('data-save')) >= 0;
      b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Saved' : 'Save this home'); b.title = on ? 'Saved' : 'Save this home';
      var t = b.querySelector('.save-t'); if (t) t.textContent = on ? 'Saved' : 'Save';
    });
    document.querySelectorAll('.saved-link').forEach(function (a) { a.hidden = !list.length; var n = a.querySelector('b'); if (n) n.textContent = list.length; });
  }
  function toggleSave(m) {
    var list = saved(), i = list.indexOf(String(m));
    if (i >= 0) list.splice(i, 1); else list.unshift(String(m));
    try { localStorage.setItem(SKEY, JSON.stringify(list.slice(0, 500))); } catch (e) {}
    savePaint();
    return i < 0;
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-save]');
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    toggleSave(b.getAttribute('data-save'));
  });
  window.addEventListener('storage', function (e) { if (e.key === SKEY) savePaint(); });     // another tab saved one
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', savePaint); else savePaint();
  var got = {};
  function data(name) {
    return got[name] || (got[name] = fetch(ROOT + 'data/' + name + '.json').then(function (r) { if (!r.ok) throw r.status; return r.json(); }));
  }
  var LL = null;
  function leaflet() {
    if (LL) return LL;
    LL = new Promise(function (ok, no) {
      var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'; document.head.appendChild(l);
      var s = document.createElement('script'); s.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      s.onload = function () { ok(window.L); }; s.onerror = no; document.head.appendChild(s);
    });
    return LL;
  }
  // a map of rows in `el`; many homes are dots (fast), a few are price pins
  function map(el, rows) {
    return leaflet().then(function (L) {
      rows = rows.filter(function (x) { return x.y && x.x; });
      if (el._map) { el._map.remove(); }
      var m = el._map = L.map(el, { scrollWheelZoom: false, preferCanvas: true });
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap contributors' }).addTo(m);
      var accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#007f79';
      var pts = [];
      rows.forEach(function (x) {
        var mk = rows.length > 250
          ? L.circleMarker([x.y, x.x], { radius: 6, color: '#fff', weight: 1.5, fillColor: accent, fillOpacity: .9 })
          : L.marker([x.y, x.x], { icon: L.divIcon({ className: 'pinwrap', html: '<span class="pin">' + short(x.p) + '</span>', iconSize: null }) });
        mk.bindPopup(function () { return card(x); }, { minWidth: 250, maxWidth: 250 });
        mk.addTo(m); pts.push([x.y, x.x]);
      });
      if (pts.length) m.fitBounds(pts, { padding: [30, 30], maxZoom: 15 }); else m.setView([53.54, -113.49], 10);
      return m;
    });
  }
  // a monthly payment: price less the down payment, Canadian semi-annual compounding (listing page, Mortgage calculator);
  // tax: the listing's estimated monthly property tax (assess.py), added in when known
  // ---- the monthly payment (Paul, December 4: "make the monthly payment calculator much nice, seems too basic"): the
  // listing page's and the mortgage page's. The payment big, monthly or every two weeks; a bar of what it's made of
  // (mortgage, property tax, condo fee, each named beside its colour); the price, rate, down payment (a slider that won't
  // go under the federal minimum) and amortization; what that means (the down payment, CMHC insurance, the mortgage, the
  // interest). Rules, checked December 4: minimum down payment 5% to $500,000, 10% of the part above to $1.5 million,
  // 20% from $1.5 million (canada.ca, Financial Consumer Agency); with under 20% down CMHC's premium on the loan, 2.80% /
  // 3.10% / 4.00% for 80.01-85 / 85.01-90 / 90.01-95% of the price borrowed, added to the mortgage (CMHC's schedule).
  // Canadian fixed-rate mortgages compound twice a year: so does this.
  var PAY_C = ['#2a78d6', '#1baf7a', '#eda100'];      // the site's checked colour-blind-safe set (the market donut's)
  function minDown(p) { return p >= 1.5e6 ? p * .2 : p > 5e5 ? 25000 + (p - 5e5) * .1 : p * .05; }
  function cmhc(ltv) { return ltv <= .8 ? 0 : ltv <= .85 ? .028 : ltv <= .9 ? .031 : .04; }
  function calc(el, price, editable, tax, fee) {
    el.classList.add('pay');
    var seg = function (name, label, opts, on) {
      return '<span class="pay-seg" role="group" aria-label="' + label + '">' + opts.map(function (o) {
        return '<button type="button" data-' + name + '="' + o[0] + '" aria-pressed="' + (o[0] === on) + '">' + o[1] + '</button>'; }).join('') + '</span>';
    };
    el.innerHTML = '<div class="pay-top"><div><p class="pay-k">Estimated payment</p><p class="pay-v"><b id="c-total"></b><span id="c-per"></span></p></div>' +
      seg('f', 'How often', [['12', 'Monthly'], ['26', 'Every 2 weeks']], '12') + '</div>' +
      '<div class="pay-bar" id="c-bar" aria-hidden="true"></div><ul class="pay-key" id="c-key"></ul>' +
      '<div class="pay-in">' +
      '<label class="pay-f"><span>Home price</span><span class="pay-box"><i>$</i><input id="c-price" inputmode="numeric" autocomplete="off" value="' + Math.round(price).toLocaleString('en-CA') + '"></span></label>' +
      '<label class="pay-f"><span>Interest rate</span><span class="pay-box"><input id="c-rate" type="number" inputmode="decimal" step="0.05" min="0" max="20" value="4.49"><i>%</i></span></label>' +
      // the down payment typed as a percent or in dollars (Paul, December 4: "instead of a sliding bar, have a button for %
      // and $"); under the federal minimum, the minimum is used and the line under it says so
      '<div class="pay-f pay-down"><span class="pay-dl"><label for="c-down">Down payment</label>' + seg('d', 'Down payment in', [['pct', '%'], ['amt', '$']], 'pct') + '</span>' +
      '<span class="pay-box"><i id="c-dpre" hidden>$</i><input id="c-down" inputmode="decimal" autocomplete="off" value="20"><i id="c-dsuf">%</i></span>' +
      '<span class="pay-hint" id="c-min"></span></div>' +
      '<div class="pay-f"><span>Amortization</span>' + seg('y', 'Amortization', [['25', '25 years'], ['30', '30 years']], '25') + '</div>' +
      '</div><dl class="pay-sum" id="c-sum"></dl><p class="pay-note">An estimate, not an offer: your lender gives the exact numbers. Canadian fixed-rate mortgages compound twice a year, and so does this. ' +
      'The minimum down payment and CMHC insurance follow the federal rules' + (tax ? '; property tax is the City assessment at this year\'s rate' : '') +
      '. Home insurance and utilities aren\'t included.</p>';
    var $ = function (id) { return el.querySelector('#' + id); }, F = 12, Y = 25, DM = 'pct';
    var num = function (v) { return +String(v).replace(/[^\d.]/g, '') || 0; };
    var PI = $('c-price'), RATE = $('c-rate'), DOWN = $('c-down');
    function go() {
      var p = num(PI.value), typed = DM === 'pct' ? p * num(DOWN.value) / 100 : num(DOWN.value), low = typed < minDown(p) - .5;
      var down = Math.min(Math.max(typed, minDown(p)), p), base = p - down, ltv = p ? base / p : 0;
      var prem = base * cmhc(ltv), loan = base + prem, rate = (+RATE.value || 0) / 100, n = Y * 12;
      var r = Math.pow(1 + rate / 2, 1 / 6) - 1, pm = loan ? (r ? loan * r / (1 - Math.pow(1 + r, -n)) : loan / n) : 0;
      var k = 12 / F, parts = [['Mortgage', pm * k]];
      if (tax) parts.push(['Property tax', tax * k]);
      if (fee) parts.push(['Condo fee', fee * k]);
      var total = parts.reduce(function (a, b) { return a + b[1]; }, 0);
      $('c-total').textContent = money(total); $('c-per').textContent = F === 12 ? 'a month' : 'every 2 weeks';
      $('c-bar').innerHTML = parts.map(function (q, i) { return '<i style="flex-grow:' + Math.max(q[1], 0) + ';background:' + PAY_C[i] + '"></i>'; }).join('');
      $('c-key').innerHTML = parts.map(function (q, i) { return '<li><i style="background:' + PAY_C[i] + '"></i>' + q[0] + ' <b>' + money(q[1]) + '</b></li>'; }).join('');
      var pc = p ? down / p * 100 : 0;
      $('c-min').textContent = (low ? 'Under the minimum for this price, so the minimum is used: ' + money(minDown(p))
        : (DM === 'pct' ? money(down) : (Math.round(pc * 10) / 10) + '%') + ' · minimum ' + money(minDown(p))) + (p >= 1.5e6 ? ' (20% from $1.5 million)' : '');
      $('c-min').classList.toggle('low', low);
      $('c-sum').innerHTML = [
        ['Cash down', money(down), (Math.round(pc * 10) / 10) + '% of the price'],
        ['CMHC insurance', prem ? money(prem) : 'Not needed', prem ? (cmhc(ltv) * 100).toFixed(2) + '%, added to the mortgage' : '20% down or more'],
        ['Mortgage', money(loan), Y + ' years at ' + (+RATE.value || 0) + '%'],
        ['Interest', money(Math.max(pm * n - loan, 0)), 'over ' + Y + ' years at this rate']
      ].map(function (d) { return '<div><dt>' + d[0] + '</dt><dd>' + d[1] + (d[2] ? '<small>' + d[2] + '</small>' : '') + '</dd></div>'; }).join('');
    }
    el.addEventListener('input', go);
    PI.addEventListener('blur', function () { var v = +String(PI.value).replace(/[^\d]/g, ''); if (v) PI.value = v.toLocaleString('en-CA'); });
    DOWN.addEventListener('blur', function () { if (DM === 'amt') { var v = num(DOWN.value); if (v) DOWN.value = Math.round(v).toLocaleString('en-CA'); } });
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-f],button[data-y],button[data-d]'); if (!b) return;
      var g = b.parentNode; g.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      if (b.dataset.f) F = +b.dataset.f;
      else if (b.dataset.y) Y = +b.dataset.y;
      else if (b.dataset.d !== DM) {          // the same down payment, the other way
        var p = num(PI.value), v = num(DOWN.value);
        DM = b.dataset.d;
        DOWN.value = DM === 'amt' ? Math.round(p * v / 100).toLocaleString('en-CA') : (p ? Math.round(v / p * 1000) / 10 : 20);
        $('c-dpre').hidden = DM !== 'amt'; $('c-dsuf').hidden = DM === 'amt';
        DOWN.focus();
      }
      go();
    });
    go();
  }
  // ---- Google address suggestions (Places API, New): the agent team's key in body data-maps (GOOGLE_MAPS_KEY).
  // No key, no suggestions: every box still works as plain text. One session token a search, as Google bills.
  var G = null, TOKEN = null;
  function gload() {
    var key = document.body.dataset.maps;
    if (!key) return Promise.reject('no key');
    if (G) return G;
    G = new Promise(function (ok, no) {
      window.__asMaps = ok;
      var s = document.createElement('script');
      s.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(key) + '&loading=async&v=weekly&callback=__asMaps';
      s.onerror = no; document.head.appendChild(s);
    }).then(function () { return google.maps.importLibrary('places'); });
    return G;
  }
  function gsuggest(q) {
    return gload().then(function (lib) {
      TOKEN = TOKEN || new lib.AutocompleteSessionToken();
      var c = (document.body.dataset.center || '').split(',').map(Number);
      var req = { input: q, sessionToken: TOKEN, includedRegionCodes: ['ca'] };
      if (c.length === 2 && c[0]) req.locationBias = { center: { lat: c[0], lng: c[1] }, radius: 50000 };
      return lib.AutocompleteSuggestion.fetchAutocompleteSuggestions(req);
    }).then(function (r) {
      return (r.suggestions || []).map(function (s) { return s.placePrediction; }).filter(Boolean).slice(0, 6).map(function (p) {
        return { n: p.mainText ? p.mainText.toString() : p.text.toString(), s: p.secondaryText ? p.secondaryText.toString() : '', full: p.text.toString(), pred: p };
      });
    });
  }
  function gpick(item) {
    var place = item.pred.toPlace();
    return place.fetchFields({ fields: ['formattedAddress', 'location'] }).then(function () {
      TOKEN = null;
      return { address: place.formattedAddress || item.full, lat: place.location.lat(), lng: place.location.lng() };
    });
  }
  // the community a spot is in: the most common among the nearest listings
  function nearHood(lat, lng) {
    return data('listings').then(function (rows) {
      var near = rows.filter(function (x) { return x.y && x.hs; }).map(function (x) {
        return [Math.pow(x.y - lat, 2) + Math.pow((x.x - lng) * 0.6, 2), x];
      }).sort(function (a, b) { return a[0] - b[0]; }).slice(0, 7), tally = {};
      near.forEach(function (n) { tally[n[1].h] = (tally[n[1].h] || 0) + 1; });
      return Object.keys(tally).sort(function (a, b) { return tally[b] - tally[a]; })[0] || '';
    });
  }
  window.AS = { addrShow: addrShow, gsuggest: gsuggest, gpick: gpick, nearHood: nearHood, maps: !!document.body.dataset.maps, root: ROOT, TYPES: TYPES, esc: esc, money: money, short: short, card: card, data: data, map: map, calc: calc,
    lurl: lurl, saved: saved, isSaved: isSaved, toggleSave: toggleSave, saveBtn: saveBtn, savePaint: savePaint };
})();
