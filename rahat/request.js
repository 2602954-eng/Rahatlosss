/* Public pages: the "Request relief" form (adds a request to the portal) and the contact form on the About page.
   Both write to the same browser storage the portal reads, so everything shows up in the portal straight away. */
(function () {
  'use strict';
  var KEY = 'reliefDemoV1', MSGKEY = 'rahatMsgV1', LOGKEY = 'reliefLogV1';
  var SAMPLE = {
    requests: [
      { id: 101, area: 'Jacobabad, Sindh', severity: 5, population: 18000, need: [600, 1500, 60, 40], given: [0, 0, 0, 0] },
      { id: 102, area: 'Swat Valley, KP', severity: 4, population: 6500, need: [300, 600, 40, 25], given: [0, 0, 0, 0] },
      { id: 103, area: 'Korangi, Karachi', severity: 3, population: 12000, need: [450, 900, 30, 10], given: [0, 0, 0, 0] },
      { id: 104, area: 'Rajanpur, Punjab', severity: 4, population: 9200, need: [400, 800, 50, 30], given: [0, 0, 0, 0] },
      { id: 105, area: 'Chitral, KP', severity: 2, population: 1800, need: [120, 200, 10, 8], given: [0, 0, 0, 0] },
      { id: 106, area: 'Muzaffarabad, AJK', severity: 3, population: 3400, need: [200, 350, 25, 15], given: [0, 0, 0, 0] },
      { id: 107, area: 'Gilgit, GB', severity: 1, population: 900, need: [60, 100, 5, 2], given: [0, 0, 0, 0] },
      { id: 108, area: 'Dera Allahyar, Balochistan', severity: 5, population: 4200, need: [250, 500, 35, 30], given: [0, 0, 0, 0] }
    ],
    stock: [1200, 3000, 150, 60]
  };
  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function valid(d) {
    return d && Array.isArray(d.requests) && Array.isArray(d.stock) && d.stock.length === 4 && d.requests.every(function (r) {
      return r && typeof r.id === 'number' && typeof r.area === 'string' && Array.isArray(r.need) && r.need.length === 4 && Array.isArray(r.given) && r.given.length === 4;
    });
  }
  function load() {
    try { var d = JSON.parse(localStorage.getItem(KEY) || 'null'); if (valid(d)) return d; } catch (e) { /* fall through */ }
    return clone(SAMPLE);
  }
  function save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch (e) { return false; } }
  function logEvent(text) {
    try {
      var a = JSON.parse(localStorage.getItem(LOGKEY) || '[]'), d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; };
      a.unshift({ t: p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()), m: text }); localStorage.setItem(LOGKEY, JSON.stringify(a.slice(0, 60)));
    } catch (e) { /* ignore */ }
  }
  function score(r) { return r.severity * 20 + Math.min(r.population, 10000) / 100; }
  function band(sc) { return sc >= 160 ? ['crit', 'Critical'] : sc >= 120 ? ['high', 'High'] : sc >= 80 ? ['mid', 'Medium'] : ['low', 'Low']; }
  function status(r) {
    var any = false, done = true;
    for (var k = 0; k < 4; k++) { if (r.given[k] > 0) any = true; if (r.given[k] < r.need[k]) done = false; }
    return done ? 'Fulfilled' : any ? 'Partial' : 'Pending';
  }
  // whole-number check: rejects empty, non-numeric, too long and out-of-range input
  function whole(s, lo, hi) {
    s = s.trim();
    if (!s) return { ok: false, msg: 'This field cannot be empty.' };
    if (!/^\d+$/.test(s) || s.length > 9) return { ok: false, msg: 'Enter a whole number, digits only.' };
    var n = parseInt(s, 10);
    if (n < lo || n > hi) return { ok: false, msg: 'Enter a number from ' + lo + ' to ' + hi + '.' };
    return { ok: true, v: n };
  }
  function setErr(id, text) { var e = $('#e_' + id), i = $('#' + id); if (e) e.textContent = text || ''; if (i) i.classList.toggle('bad', !!text); }

  // ---------------------------------------------------------------- Request relief
  var form = $('#helpForm');
  function renderRecent() {
    var box = $('#recent'); if (!box) return;
    var rs = load().requests.slice(-5).reverse();
    box.innerHTML = rs.length ? rs.map(function (r) {
      var sc = score(r), b = band(sc), st = status(r);
      return '<li><div><b>' + esc(r.area) + '</b><small>Reference ' + r.id + ' &middot; ' + r.population.toLocaleString('en-US') + ' people</small></div>' +
        '<div class="rr"><span class="pill ' + b[0] + '">' + b[1] + ' ' + sc.toFixed(0) + '</span><span class="pill ' + (st === 'Fulfilled' ? 'full' : st === 'Partial' ? 'partial' : 'pending') + '">' + st + '</span></div></li>';
    }).join('') : '<li class="empty">No requests yet.</li>';
  }
  if (form) {
    renderRecent();
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var ok = true, v = {}, f = ['area', 'region', 'pop', 'n0', 'n1', 'n2', 'n3'];
      f.forEach(function (x) { setErr(x, ''); });
      var area = $('#area').value.trim(); if (!area) { setErr('area', 'Please enter the name of the area.'); ok = false; } else if (area.length > 40) { setErr('area', 'Please keep the name under 40 characters.'); ok = false; }
      var region = $('#region').value; if (!region) { setErr('region', 'Please choose a province or region.'); ok = false; }
      var p = whole($('#pop').value, 1, 10000000); if (!p.ok) { setErr('pop', p.msg); ok = false; } else v.pop = p.v;
      v.need = [];
      for (var k = 0; k < 4; k++) { var n = whole($('#n' + k).value, 0, 1000000); if (!n.ok) { setErr('n' + k, n.msg); ok = false; } else v.need.push(n.v); }
      if (ok && v.need.every(function (x) { return x === 0; })) { setErr('n0', 'Enter at least one item that is needed.'); ok = false; }
      var out = $('#helpMsg');
      if (!ok) { out.className = 'msg bad'; out.textContent = 'Please fix the highlighted fields.'; return; }
      var d = load(), id = d.requests.reduce(function (m, r) { return Math.max(m, r.id); }, 100) + 1;
      var r = { id: id, area: area + ', ' + region, severity: parseInt($('#sev').value, 10), population: v.pop, need: v.need, given: [0, 0, 0, 0] };
      d.requests.push(r);
      if (!save(d)) { out.className = 'msg bad'; out.textContent = 'Your browser blocked saving. Please allow site storage and try again.'; return; }
      logEvent('Relief request ' + id + ' received from the public form (' + r.area + ')');
      var sc = score(r), b = band(sc);
      $('#doneRef').textContent = id; $('#doneScore').textContent = sc.toFixed(1); $('#doneBand').textContent = b[1]; $('#doneBand').className = 'pill ' + b[0];
      $('#doneArea').textContent = r.area;
      $('#helpDone').hidden = false; form.hidden = true; renderRecent(); $('#helpDone').scrollIntoView({ block: 'nearest' });
    });
    $('#again').addEventListener('click', function () { form.reset(); $('#n0').value = $('#n1').value = $('#n2').value = $('#n3').value = '0'; $('#helpMsg').textContent = ''; $('#helpDone').hidden = true; form.hidden = false; $('#area').focus(); });
  }

  // ---------------------------------------------------------------- Contact form (About page)
  var mf = $('#msgForm');
  if (mf) {
    mf.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = $('#mName').value.trim(), email = $('#mEmail').value.trim(), text = $('#mText').value.trim(), ok = true;
      ['mName', 'mEmail', 'mText'].forEach(function (x) { setErr(x, ''); });
      if (name.length < 2) { setErr('mName', 'Please enter your name.'); ok = false; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { setErr('mEmail', 'Please enter a valid email address.'); ok = false; }
      if (text.length < 10) { setErr('mText', 'Please write at least 10 characters.'); ok = false; } else if (text.length > 1000) { setErr('mText', 'Please keep the message under 1000 characters.'); ok = false; }
      var out = $('#mMsg');
      if (!ok) { out.className = 'msg bad'; out.textContent = 'Please fix the highlighted fields.'; return; }
      var a = []; try { a = JSON.parse(localStorage.getItem(MSGKEY) || '[]'); if (!Array.isArray(a)) a = []; } catch (x) { a = []; }
      a.unshift({ name: name, email: email, text: text, when: new Date().toLocaleString('en-GB') });
      try { localStorage.setItem(MSGKEY, JSON.stringify(a.slice(0, 200))); } catch (x) { out.className = 'msg bad'; out.textContent = 'Your browser blocked saving. Please allow site storage.'; return; }
      logEvent('Message received from ' + name);
      mf.reset(); out.className = 'msg ok'; out.textContent = 'Thank you. Your message was saved and is now in the portal under Messages.';
    });
  }
})();
