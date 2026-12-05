/* The listing page (listing/<address>-<mls>/, build.py listing_body, its content already in the HTML; or the viewer
   /listing/?mls=...): draws data/l/<mls>.json (build.py shape()), sends CREA's analytics beacon
   (DDF® Rules 5.c), opens photos full size, works out a monthly payment and shows similar homes nearby. A listing that
   has left the feed has no file: "no longer for sale". The sidebar's tour request: in person or by video, ASAP or a
   day in the next two weeks, then name and email; site.js folds the choices (data-note) into the message. */
(function () {
  var AS = window.AS, B = document.body.dataset, ROOT = B.root, $ = function (id) { return document.getElementById(id); };
  var esc = AS.esc, money = AS.money, TYPES = AS.TYPES;
  // a listing's own page carries its number (build.py listing_body, data-mls); the viewer takes it from ?mls=
  var OWN = ($('lp') && $('lp').dataset.mls) || '';
  var mls = (OWN || new URLSearchParams(location.search).get('mls') || '').trim();
  var file = mls.toLowerCase().replace(/[^a-z0-9]+/g, '-');

  // one H1 a page: the address's own H1 says it, moved into the notice (the listing's body stays hidden)
  function gone() {
    var h = $('lp-addr'); h.textContent = 'This home is no longer for sale'; $('lp-gone').insertBefore(h, $('lp-gone').firstChild);
    $('lp-wait').hidden = true; $('lp-gone').hidden = false; document.title = 'No longer for sale';
  }
  if (!file) return gone();

  function beacon(x) {
    if (!B.dest || !x.key) return;
    var id; try { id = localStorage.getItem('ddfUuid'); if (!id) { id = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2)); localStorage.setItem('ddfUuid', id); } } catch (e) { id = 'anon'; }
    new Image().src = 'https://analytics.crea.ca/LogEvents.svc/LogEvents?ListingID=' + encodeURIComponent(x.key) +
      '&DestinationID=' + encodeURIComponent(B.dest) + '&EventType=view&UUID=' + encodeURIComponent(id + '-' + B.dest) +
      '&LanguageID=1&ReferralURL=' + encodeURIComponent(document.referrer || location.href);
  }
  function lightbox(list, i) {
    var d = document.createElement('div'); d.className = 'lb'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Photos');
    d.innerHTML = '<img alt=""><button class="pv" aria-label="Previous">‹</button><button class="nx" aria-label="Next">›</button><button class="x" aria-label="Close">×</button><span class="n"></span>';
    var img = d.querySelector('img'), n = d.querySelector('.n');
    function show() { img.src = list[i]; n.textContent = (i + 1) + ' / ' + list.length; }
    function close() { d.remove(); document.removeEventListener('keydown', key); }
    function key(e) { if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') { i = (i + 1) % list.length; show(); } if (e.key === 'ArrowLeft') { i = (i - 1 + list.length) % list.length; show(); } }
    d.querySelector('.x').onclick = close;
    d.querySelector('.nx').onclick = function () { i = (i + 1) % list.length; show(); };
    d.querySelector('.pv').onclick = function () { i = (i - 1 + list.length) % list.length; show(); };
    d.addEventListener('click', function (e) { if (e.target === d) close(); });
    document.addEventListener('keydown', key);
    document.body.appendChild(d); show();
  }
  tour();
  contact();
  // Contact on the agent and lender cards (Paul, December 4): one window, its words for whoever's button it was. The
  // lender's message goes to the agent with "For the lender: <name (company)>" at its top (site.js data-note)
  function contact() {
    var W = $('cm'), F = $('cm-f');
    if (!W) return;
    var last = null;
    function shut() { W.hidden = true; document.documentElement.classList.remove('ss-on'); if (last) last.focus(); }
    document.querySelectorAll('[data-contact]').forEach(function (b) {
      b.onclick = function () {
        last = b;
        var lender = b.dataset.contact === 'lender', home = ($('lp-addr').textContent || '').trim() || 'this home';
        $('cm-k').textContent = lender ? 'Preferred lender' : 'Your agent';
        $('cm-t').textContent = 'Contact ' + b.dataset.name;
        $('cm-lender').disabled = !lender; $('cm-lender').value = lender ? b.dataset.who : '';
        $('cm-mls').value = ($('lp-mls') || {}).value || ''; $('cm-addr').value = ($('lp-addr-in') || {}).value || '';
        $('cm-msg').value = lender ? 'I\'d like to talk about a mortgage for ' + home + '.' : 'I\'d like more information about ' + home + '.';
        F.querySelector('.form-msg').textContent = '';
        W.hidden = false; document.documentElement.classList.add('ss-on');
        setTimeout(function () { F.querySelector('[name=first_name]').focus(); }, 30);
      };
    });
    $('cm-x').onclick = shut;
    W.addEventListener('click', function (e) { if (e.target === W) shut(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !W.hidden) shut(); });
    F.addEventListener('sent', function () { setTimeout(shut, 2600); });
  }
  function tour() {
    var f = $('tour'), strip = $('tour-days');
    if (!f) return;
    var D = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var DL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    var ML = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    // the first is today, with its date for the agent (Paul, December 4: "change this button to say Today"; it was Soonest)
    var t0 = new Date(), today = 'Today, ' + DL[t0.getDay()] + ', ' + ML[t0.getMonth()] + ' ' + t0.getDate();
    var h = '<label class="td asap"><input type="radio" name="tour_day" value="' + today + '" data-note="Day" checked><b>Today</b></label>';    // text only (Paul, December 4)
    for (var i = 1; i <= 14; i++) {
      var d = new Date(); d.setDate(d.getDate() + i);
      h += '<label class="td"><input type="radio" name="tour_day" data-note="Day" value="' + DL[d.getDay()] + ', ' + ML[d.getMonth()] + ' ' + d.getDate() + '"><small>' +
        D[d.getDay()] + '</small><b>' + d.getDate() + '</b><small>' + M[d.getMonth()] + '</small></label>';
    }
    strip.innerHTML = h;
    var nav = f.querySelectorAll('.td-nav');
    function arrows() { nav[0].hidden = strip.scrollLeft < 4; nav[1].hidden = strip.scrollLeft + strip.clientWidth > strip.scrollWidth - 4; }
    nav.forEach(function (b) { b.onclick = function () { strip.scrollBy({ left: +b.dataset.go * strip.clientWidth * .8, behavior: 'smooth' }); }; });
    strip.addEventListener('scroll', arrows, { passive: true }); window.addEventListener('resize', arrows); arrows();
    var step = f.querySelector('.tour-step'), more = f.querySelector('.tour-more'), ask = f.querySelector('.tour-q');
    function tourOn(on) { f.querySelectorAll('[name=tour_kind],[name=tour_day],[name=tour_time]').forEach(function (e) { e.disabled = !on; }); f.querySelector('.tour-time').hidden = !on; }
    function open(asking) {
      tourOn(!asking);
      var k = f.querySelector('[name=tour_kind]:checked').value, d = f.querySelector('[name=tour_day]:checked').value;
      $('tour-pick').textContent = asking ? '' : (k === 'In person' ? 'In-person tour' : 'Video chat tour') + ' · ' + (d.indexOf('Today') === 0 ? 'today' : d);
      f.querySelector('.tour-pick').hidden = asking;
      $('tour-h').textContent = asking ? 'Ask about this home' : 'Tour this home';
      $('tour-send').textContent = asking ? 'Send' : 'Request tour';
      f.querySelector('[name=message]').placeholder = asking ? 'Your question about this home' : 'Anything I should know? (optional)';
      // More information (Paul, December 4: "that button below the request tour button"): the message written for this home
      if (asking && !f.querySelector('[name=message]').value) f.querySelector('[name=message]').value = 'I\'d like more information about ' + (($('lp-addr').textContent || '').trim() || 'this home') + '.';
      step.hidden = true; more.hidden = false; ask.hidden = true;
      f.querySelector('[name=first_name]').focus();
    }
    f.querySelector('.tour-go').onclick = function () { open(false); };
    f.querySelector('.tour-ask').onclick = function () { open(true); };
    f.querySelector('.tour-back').onclick = function () { tourOn(true); step.hidden = false; more.hidden = true; ask.hidden = false; $('tour-h').textContent = 'Tour this home'; arrows(); };
  }
  // each listing's file: in the website's own listings site (build.py details), or data/ for one built before
  var LB = document.body.dataset.listings || ROOT + 'data/';
  fetch(LB + 'l/' + file + '.json').then(function (r) { if (!r.ok) throw r.status; return r.json(); }).then(function (x) {
    // the viewer, for a listing that has its own page: go there (one address a listing, for links already shared)
    if (!OWN && x.url && B.lpages === '1') { location.replace(ROOT + x.url); return; }
    var title = x.addr || (TYPES[x.type] + ' in ' + x.hood);
    var town = ROOT + 'communities/' + x.town_slug + '/', hood = x.hood_slug ? town + x.hood_slug + '/' : '';
    document.title = title + ', ' + x.city + ' | ' + money(x.price);
    $('lp-crumbs').innerHTML = '<a href="' + ROOT + '">Home</a> <span>›</span> <a href="' + ROOT + 'communities/">Communities</a> <span>›</span> <a href="' + town + '">' + esc(x.city) + '</a>' +
      (hood ? ' <span>›</span> <a href="' + hood + '">' + esc(x.hood) + '</a>' : '');
    $('lp-addr').textContent = AS.addrShow ? AS.addrShow(title) : title;    // the dash (build.py addr_show)
    // the town with its province and postal code (build.py listing_body draws the same; Paul, December 4)
    var pc = String(x.postal || '').replace(/\s+/g, '').toUpperCase();
    pc = /^[A-Z]\d[A-Z]\d[A-Z]\d$/.test(pc) ? pc.slice(0, 3) + ' ' + pc.slice(3) : String(x.postal || '').trim();
    $('lp-area').innerHTML = '<i class="ic ic-pin"></i> ' + (hood ? '<a href="' + hood + '">' + esc(x.hood) + '</a>, ' : '') + esc(x.city) + ', AB' + (pc ? ' ' + esc(pc) : '');
    // the town's and community's short addresses (build.py shorten): from the site's places by id (town, town/community);
    // the old addresses above forward to them in the meantime
    if (window.AS && AS.data) AS.data('places').then(function (pl) {
      var by = {}; (pl || []).forEach(function (p) { if (p.i) by[p.i] = p.u; });
      var to = {}; to[town] = by[x.town_slug]; if (hood) to[hood] = by[x.town_slug + '/' + x.hood_slug];
      document.querySelectorAll('#lp-crumbs a, #lp-area a').forEach(function (a) { var u = to[a.getAttribute('href')]; if (u) a.setAttribute('href', u); });
    }).catch(function () {});
    $('lp-price').textContent = money(x.price);
    var chips = [TYPES[x.type]];
    if (x.beds != null && x.type !== 'land') chips.push('<i class="ic ic-bed"></i>' + x.beds + (x.beds === 1 ? ' bedroom' : ' bedrooms'));
    var bt = x.half ? (x.baths - x.half) + '.' + x.half : String(x.baths);
    if (x.baths) chips.push('<i class="ic ic-bath"></i>' + bt + (bt === '1' ? ' bathroom' : ' bathrooms'));    // full.half (build.py bath_text)
    if (x.sqft) chips.push('<i class="ic ic-size"></i>' + x.sqft.toLocaleString('en-CA') + ' sq ft');
    if (x.lot && x.type !== 'condo') chips.push(esc(x.lot));     // no lot for an apartment (build.py shape)
    if (x.year) chips.push('Built ' + x.year);
    $('lp-specs').innerHTML = chips.map(function (c) { return '<span>' + c + '</span>'; }).join('');
    // Save, Share, Street View and Directions (Paul, December 3, after comparing with elevaterealtygroup.ca). Street View
    // and Directions open Google Maps (no key) and only when the listing shows its address (InternetAddressDisplayYN).
    // Directions go by the whole address with its town, province and postal code (Paul, December 4: the feed's map point
    // can be wrong or missing, as Morinville's in Surrey, BC); Street View needs the map point
    var page = location.origin + location.pathname + (OWN ? '' : '?mls=' + encodeURIComponent(x.mls)), ll = x.lat + ',' + x.lng;
    var full = x.addr ? x.addr.replace(/^#\s*([0-9A-Za-z]+)\s+/, '$1-') + ', ' + x.city + ', AB' + (pc ? ' ' + pc : '') + ', Canada' : '';
    $('lp-acts').innerHTML = AS.saveBtn(x.mls).replace('class="save"', 'class="act act-save save-act"').replace('</i></button>', '</i><span class="save-t">' + (AS.isSaved(x.mls) ? 'Saved' : 'Save') + '</span></button>') +
      '<div class="share-w"><button type="button" class="act act-share" id="lp-share" aria-haspopup="true" aria-expanded="false"><i class="ic ic-share"></i><span>Share</span></button>' +
      '<div class="share-m" id="lp-sharem" hidden><button type="button" data-copy><i class="ic ic-link"></i>Copy link</button>' +
      '<a href="mailto:?subject=' + encodeURIComponent(title + ', ' + x.city + ' · ' + money(x.price)) + '&amp;body=' + encodeURIComponent(page) + '"><i class="ic ic-mail"></i>Email</a>' +
      '<a href="https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(page) + '" target="_blank" rel="noopener"><i class="ic ic-fb"></i>Facebook</a></div></div>' +
      (x.addr && x.lat && x.lng ? '<a class="act act-street" href="https://www.google.com/maps/@?api=1&amp;map_action=pano&amp;viewpoint=' + ll + '" target="_blank" rel="noopener"><span>Street View</span></a>' : '') +
      (full ? '<a class="act act-dir" href="https://www.google.com/maps/dir/?api=1&amp;destination=' + encodeURIComponent(full) + '" target="_blank" rel="noopener"><span>Directions</span></a>' : '');
    var sb = $('lp-share'), sm = $('lp-sharem');
    sb.onclick = function (e) {
      e.stopPropagation();
      if (navigator.share && matchMedia('(pointer:coarse)').matches) { navigator.share({ title: document.title, url: page }).catch(function () {}); return; }
      sm.hidden = !sm.hidden; sb.setAttribute('aria-expanded', !sm.hidden);
    };
    document.addEventListener('click', function (e) { if (!sm.hidden && !sm.contains(e.target)) { sm.hidden = true; sb.setAttribute('aria-expanded', 'false'); } });
    sm.querySelector('[data-copy]').onclick = function () {
      var b = this, done = function () { b.lastChild.textContent = 'Link copied'; setTimeout(function () { b.lastChild.textContent = 'Copy link'; }, 2000); };
      if (navigator.clipboard) navigator.clipboard.writeText(page).then(done, function () { prompt('Copy this link', page); });
      else prompt('Copy this link', page);
    };
    $('lp-court').textContent = 'MLS® ' + x.mls + ' · Courtesy of ' + x.office;
    $('lp-courtesy').textContent = x.courtesy;
    document.querySelectorAll('.lp-board').forEach(function (e) { e.textContent = x.board; });
    $('lp-rca').href = x.rca;
    // the "(id:NNNNN)" CREA leaves at the end, small and grey (build.py does the same); the words are as CREA sends them
    $('lp-remarks').innerHTML = esc(x.remarks || '').replace(/(\(id:\d+\))(\s*)$/, '<span class="rid">$1</span>$2');
    // a fact with a link: the building, to its page on the team's condo site (build.py building_of)
    $('lp-facts').innerHTML = x.facts.map(function (f) { return '<div><dt>' + esc(f[0]) + '</dt><dd>' + (f[2] ? '<a href="' + esc(f[2]) + '">' + esc(f[1]) + '</a>' : esc(f[1])) + '</dd></div>'; }).join('');
    if (x.features.length) $('lp-features').innerHTML = '<h2>Features</h2><dl class="facts">' +
      x.features.map(function (f) { return '<div><dt>' + esc(f[0]) + '</dt><dd>' + esc(f[1]) + '</dd></div>'; }).join('') + '</dl>';
    // the Size column only when the feed gave some room a size (Paul, December 3: an empty column looks broken); Level likewise
    // Total size: the room's floor area in m² and sq ft (build.py, December 4)
    var sized = x.rooms.some(function (r) { return r[2]; }), levelled = x.rooms.some(function (r) { return r[1]; }), areas = x.rooms.some(function (r) { return r[3]; });
    if (x.rooms.length) $('lp-rooms').innerHTML = '<h2>Rooms</h2><div style="overflow-x:auto"><table><thead><tr><th>Room</th>' +
      (levelled ? '<th>Level</th>' : '') + (sized ? '<th>Size</th>' : '') + (areas ? '<th>Total size</th>' : '') + '</tr></thead><tbody>' +
      x.rooms.map(function (r) { return '<tr><td>' + esc(r[0]) + '</td>' + (levelled ? '<td>' + esc(r[1]) + '</td>' : '') +
        (sized ? '<td>' + esc(r[2]) + '</td>' : '') + (areas ? '<td>' + esc(r[3] || '') + '</td>' : '') + '</tr>'; }).join('') + '</tbody></table></div>';
    if (x.price) AS.calc($('lp-calc'), x.price, true, x.tax_m, x.cf);
    var tn = x.tax_note;
    if (tn) { $('lp-taxnote').innerHTML = 'The ' + tn.year + ' City assessment comes from ' + esc(tn.licence) + '. The property tax is an estimate at the City\'s ' +
      tn.year + ' residential rate ($' + tn.per_k + ' per $1,000 of assessment); separately titled parking or storage is assessed and taxed on its own. Check it with the <a href="' +
      esc(tn.estimator) + '" target="_blank" rel="noopener">City of ' + esc(tn.city) + ' tax estimator</a>.'; $('lp-taxnote').hidden = false; }
    // a map on every listing (build.py map_html draws the same; Paul, December 4): the pin, else the area with no pin.
    // A listing's own page has it in the HTML already: left as it is (the iframe would load twice)
    var MAP = $('lp-map'), mf = function (v) { return (+v).toFixed(6); };
    if (!MAP.firstElementChild) {
      if (x.addr && x.lat && x.lng) MAP.innerHTML = '<h2>Location</h2><iframe class="mapf" loading="lazy" title="Map" src="https://www.openstreetmap.org/export/embed.html?bbox=' +
        mf(x.lng - .012) + ',' + mf(x.lat - .007) + ',' + mf(x.lng + .012) + ',' + mf(x.lat + .007) + '&amp;layer=mapnik&amp;marker=' + mf(x.lat) + ',' + mf(x.lng) + '"></iframe>';
      else if (x.area_map) MAP.innerHTML = '<h2>Location</h2><iframe class="mapf" loading="lazy" title="Map of ' + esc(x.area_map[2]) + '" src="https://www.openstreetmap.org/export/embed.html?bbox=' +
        mf(x.area_map[1] - .025) + ',' + mf(x.area_map[0] - .014) + ',' + mf(x.area_map[1] + .025) + ',' + mf(x.area_map[0] + .014) + '&amp;layer=mapnik"></iframe>' +
        '<p class="small fine map-cap">The area around ' + esc(x.area_map[2]) + '. This listing\'s exact location isn\'t shown.</p>';
    }
    // Getting around (build.py around_html: change both): plain facts with their sources
    // cards, as build.py around_html (December 4): transit, then each kind with its nearest named places, linked out
    var trow = function (r) {
      var i = r[1].lastIndexOf(' · '), name = i >= 0 ? r[1].slice(0, i) : '', dist = i >= 0 ? r[1].slice(i + 3) : r[1];
      return name ? '<li><span class="ga-nm"><small>' + esc(r[0]) + '</small>' + esc(name) + '</span><span>' + esc(dist) + '</span></li>'
        : '<li><span class="ga-nm">' + esc(r[0]) + '</span><span>' + esc(dist) + '</span></li>';
    };
    if (x.around && x.around.kinds && !$('lp-around').firstElementChild) $('lp-around').innerHTML = '<h2>Getting around</h2><div class="ga">' +
      (x.around.rows && x.around.rows.length ? '<div class="ga-c"><p class="ga-h"><i class="ga-i k-transit"></i><b>Transit</b></p><ul class="ga-l">' + x.around.rows.map(trow).join('') + '</ul></div>' : '') +
      x.around.kinds.map(function (k) {
        return '<div class="ga-c"><p class="ga-h"><i class="ga-i k-' + esc(k.k) + '"></i><b>' + esc(k.label) + '</b><span>' + (k.n ? k.n + ' within 1 km' : 'None within 1 km') + '</span></p>' +
          (k.near.length ? '<ul class="ga-l">' + k.near.map(function (p) {      // build.py near_li: directions, then its website
            return '<li><span class="ga-pl"><a href="' + esc(p[2]) + '" target="_blank" rel="nofollow noopener" title="Directions from this home">' + esc(p[0]) + '</a>' +
              (p[3] ? '<a class="ga-web" href="' + esc(p[3]) + '" target="_blank" rel="nofollow noopener">Website</a>' : '') + '</span><span>' + esc(p[1]) + '</span></li>';
          }).join('') + '</ul>' : '') + '</div>';
      }).join('') + '</div><p class="small fine around-note">' + (function (n, l) {
        return l && n.indexOf(esc(l[0])) >= 0 ? n.replace(esc(l[0]), '<a href="' + esc(l[1]) + '" target="_blank" rel="noopener">' + esc(l[0]) + '</a>') : n;
      })(esc(x.around.note || ''), x.around.link) + '</p>';
    else if (x.around && x.around.rows && x.around.rows.length && !$('lp-around').firstElementChild) $('lp-around').innerHTML = '<h2>Getting around</h2><dl class="facts around">' +
      x.around.rows.map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('') +
      '</dl><p class="small fine around-note">' + (function (n, l) {      // the licence linked where its terms ask (Calgary's)
        return l && n.indexOf(esc(l[0])) >= 0 ? n.replace(esc(l[0]), '<a href="' + esc(l[1]) + '" target="_blank" rel="noopener">' + esc(l[0]) + '</a>') : n;
      })(esc(x.around.note || ''), x.around.link) + '</p>';
    var g = $('lp-gallery'), ph = x.photos || [];
    g.className = 'gallery n' + Math.min(ph.length, 5);
    g.innerHTML = ph.slice(0, 5).map(function (u, i) {
      return '<img src="' + esc(u) + '" alt="Photo ' + (i + 1) + ' of ' + esc(title) + '"' + (i ? ' loading="lazy"' : '') + ' data-i="' + i + '">';
    }).join('') + (ph.length > 1 ? '<button class="btn sm all" type="button" data-i="0">All ' + ph.length + ' photos</button>' : '') || '<p class="nophoto">Photos coming soon</p>';
    g.addEventListener('click', function (e) { var i = e.target.getAttribute('data-i'); if (i != null && ph.length) lightbox(ph, +i); });
    $('lp-mls').value = x.mls; $('lp-addr-in').value = title + ', ' + x.city;
    $('lp-wait').hidden = true; $('lp-body').hidden = false;
    beacon(x);
    // similar homes: the same community (else town) and type, closest in price; four, two by two (Paul, December 4)
    AS.data('listings').then(function (rows) {
      var same = rows.filter(function (y) { return y.m !== x.mls && y.t === x.type && (x.hood_slug ? y.hs === x.hood_slug : y.ts === x.town_slug); });
      if (same.length < 4) same = rows.filter(function (y) { return y.m !== x.mls && y.t === x.type && y.ts === x.town_slug && (!x.area || y.q === x.area); });
      same.sort(function (a, b) { return Math.abs((a.p || 0) - x.price) - Math.abs((b.p || 0) - x.price); });
      if (same.length) $('lp-similar').innerHTML = '<div class="sec-h" style="margin-top:48px"><h2>Similar homes nearby</h2>' +
        (hood ? '<a class="more" href="' + hood + '">More in ' + esc(x.hood) + ' →</a>' : '') + '</div><div class="cards">' + same.slice(0, 4).map(AS.card).join('') + '</div>';
    });
  }).catch(function () { if (!OWN) gone(); });     // its own page keeps the content in its HTML
})();
