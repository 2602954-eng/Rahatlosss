/* Rahat management portal: score calculator, request register, inventory, allocation, report, messages, file saving and activity log. */
(function () {
  'use strict';

  // ------------------------------------------------------------------ constants
  var MAX = 1000;
  var NAMES = ['Food', 'Water', 'Medicine', 'Shelter'];
  var UNITS = ['packs', 'litres', 'kits', 'tents'];
  var KEY = 'reliefDemoV1';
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

  var store = { requests: [], stock: [0, 0, 0, 0] };
  var linked = null; // file handle chosen with "Link a data file" (Chrome and Edge)
  var MSGKEY = 'rahatMsgV1';

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function padR(s, w) { s = String(s); while (s.length < w) s += ' '; return s; }
  function num(n) { return Number(n).toLocaleString('en-US'); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  // ------------------------------------------------------------------ persistence (like the .txt files)
  function resetStore() { store.requests = clone(SAMPLE.requests); store.stock = SAMPLE.stock.slice(); }
  function validData(d) {
    if (!d || !Array.isArray(d.requests) || !Array.isArray(d.stock) || d.stock.length !== 4) return false;
    return d.requests.every(function (r) {
      return r && typeof r.id === 'number' && typeof r.area === 'string' && typeof r.severity === 'number' &&
        typeof r.population === 'number' && Array.isArray(r.need) && r.need.length === 4 && Array.isArray(r.given) && r.given.length === 4;
    });
  }
  function loadStore() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) { var d = JSON.parse(raw); if (validData(d)) { store.requests = d.requests; store.stock = d.stock; return; } }
    } catch (e) { /* storage unavailable: use sample data */ }
    resetStore();
  }
  function saveStore() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* ignore */ } }

  // ------------------------------------------------------------------ core logic
  function calculateScore(severity, population) {
    if (population > 10000) population = 10000;
    return severity * 20 + population / 100.0;
  }
  function scoreOf(r) { return calculateScore(r.severity, r.population); }
  function findById(id) { for (var i = 0; i < store.requests.length; i++) { if (store.requests[i].id === id) return i; } return -1; }
  function getStatus(r) {
    var any = false, complete = true;
    for (var k = 0; k < 4; k++) { if (r.given[k] > 0) any = true; if (r.given[k] < r.need[k]) complete = false; }
    if (complete) return 'Fulfilled';
    return any ? 'Partial' : 'Pending';
  }
  function sortRequests() { // bubble sort, highest score first
    var a = store.requests;
    for (var i = 0; i < a.length - 1; i++) {
      for (var j = 0; j < a.length - 1 - i; j++) {
        if (scoreOf(a[j]) < scoreOf(a[j + 1])) { var t = a[j]; a[j] = a[j + 1]; a[j + 1] = t; }
      }
    }
  }
  function allocateResources() {
    sortRequests();
    var total = [0, 0, 0, 0], served = 0, log = [];
    store.requests.forEach(function (r) {
      var got = false;
      for (var k = 0; k < 4; k++) {
        var remaining = r.need[k] - r.given[k];
        var give = remaining;
        if (store.stock[k] < remaining) give = store.stock[k];
        if (give > 0) { r.given[k] += give; store.stock[k] -= give; total[k] += give; got = true; }
      }
      if (got) { served++; log.push('  Request ' + r.id + ' (' + r.area + ', score ' + scoreOf(r).toFixed(1) + ') -> ' + getStatus(r)); }
    });
    return { log: log, total: total, served: served };
  }
  // whole-number check: rejects empty, non-numeric, too long and out-of-range input
  function parseWhole(s, lo, hi) {
    if (s.length === 0) return { ok: false, msg: 'input cannot be empty.' };
    var valid = true;
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i);
      if (ch === '-' && i === 0 && s.length > 1) continue;
      if (ch < '0' || ch > '9') valid = false;
    }
    if (!valid || s.length > 9) return { ok: false, msg: 'please enter a valid whole number.' };
    var x = parseInt(s, 10);
    if (x < lo || x > hi) return { ok: false, msg: 'number must be between ' + lo + ' and ' + hi + '.' };
    return { ok: true, value: x };
  }

  // ------------------------------------------------------------------ text builders used by the report and allocation views
  function tableHeaderText() {
    return padR('ID', 7) + padR('Area', 20) + padR('Sev', 5) + padR('People', 10) + padR('Score', 8) + padR('Status', 11) +
      'Need F/W/M/S | Given F/W/M/S\n' + new Array(86).join('-') + '\n';
  }
  function rowText(r) {
    return padR(r.id, 7) + padR(r.area.slice(0, 19), 20) + padR(r.severity, 5) + padR(r.population, 10) +
      padR(scoreOf(r).toFixed(1), 8) + padR(getStatus(r), 11) + r.need.join('/') + ' | ' + r.given.join('/') + '\n';
  }
  function stockText() {
    var t = '\n--- Current Stock ---\n';
    for (var k = 0; k < 4; k++) t += '  ' + padR(NAMES[k], 10) + ': ' + store.stock[k] + ' ' + UNITS[k] + '\n';
    return t;
  }
  function allocText(res) {
    var t = '';
    if (res.served === 0) t += 'Nothing allocated (no unmet needs, or stock is empty).\n';
    else {
      t += res.log.join('\n') + '\n\nDistributed in this run:\n';
      for (var k = 0; k < 4; k++) t += '  ' + padR(NAMES[k], 10) + ': ' + res.total[k] + ' ' + UNITS[k] + '\n';
    }
    return t + stockText();
  }
  function reportText() {
    var needT = [0, 0, 0, 0], givenT = [0, 0, 0, 0], f = 0, p = 0, pe = 0, people = 0;
    var line = new Array(62).join('-');
    var t = 'SMART DISASTER RELIEF - DISTRIBUTION REPORT\n' + new Array(62).join('=') + '\n';
    t += padR('Rank', 6) + padR('ID', 7) + padR('Area', 20) + padR('Score', 8) + padR('Status', 11) + 'Given/Needed (F, W, M, S)\n' + line + '\n';
    store.requests.forEach(function (r, i) {
      var st = getStatus(r);
      if (st === 'Fulfilled') f++; else if (st === 'Partial') p++; else pe++;
      people += r.population;
      var parts = [];
      for (var k = 0; k < 4; k++) { parts.push(r.given[k] + '/' + r.need[k]); needT[k] += r.need[k]; givenT[k] += r.given[k]; }
      t += padR(i + 1, 6) + padR(r.id, 7) + padR(r.area.slice(0, 19), 20) + padR(scoreOf(r).toFixed(1), 8) + padR(st, 11) + parts.join(', ') + '\n';
    });
    t += line + '\nRequests: ' + store.requests.length + '  (Fulfilled ' + f + ', Partial ' + p + ', Pending ' + pe + ')\n';
    t += 'Total people affected: ' + people + '\n\nResource summary:\n';
    for (var k = 0; k < 4; k++) t += '  ' + padR(NAMES[k], 10) + ' distributed ' + givenT[k] + ' of ' + needT[k] + ' ' + UNITS[k] + ' requested; ' + store.stock[k] + ' left in stock\n';
    return t;
  }

  // ------------------------------------------------------------------ score calculator
  function band(score) {
    if (score >= 160) return { k: 'crit', label: 'Critical', c: 'var(--crit)' };
    if (score >= 120) return { k: 'high', label: 'High', c: 'var(--high)' };
    if (score >= 80) return { k: 'mid', label: 'Medium', c: 'var(--mid)' };
    return { k: 'low', label: 'Low', c: 'var(--low)' };
  }
  function updateCalc() {
    var s = parseInt($('#sev').value, 10), p = parseInt($('#pop').value, 10);
    var sc = calculateScore(s, p), b = band(sc);
    $('#sevOut').textContent = s;
    $('#popOut').textContent = num(p) + (p > 10000 ? ' (counted as 10,000)' : '');
    $('#scoreVal').textContent = sc.toFixed(1);
    $('#partSev').textContent = s * 20;
    $('#partPop').textContent = (Math.min(p, 10000) / 100).toFixed(0);
    var bar = $('#meterBar'); bar.style.width = (sc / 200 * 100) + '%'; bar.style.background = b.c;
    var pill = $('#band'); pill.textContent = b.label; pill.className = 'pill ' + b.k;
  }
  $('#sev').addEventListener('input', updateCalc);
  $('#pop').addEventListener('input', updateCalc);
  updateCalc();

  function copyText(text, msgEl, okMsg) {
    function fail() { msgEl.className = 'msg bad'; msgEl.textContent = 'Copy is blocked in this view. Select the text and press Ctrl+C.'; }
    try {
      navigator.clipboard.writeText(text).then(function () { msgEl.className = 'msg ok'; msgEl.textContent = okMsg; setTimeout(function () { msgEl.textContent = ''; }, 2500); }, fail);
    } catch (e) { fail(); }
  }

  // ------------------------------------------------------------------ demo: tabs
  function selectSub(id) {
    $$('.tab.sub').forEach(function (b) { b.setAttribute('aria-selected', b.getAttribute('data-sub') === id); });
    $$('.panel').forEach(function (p) { p.hidden = p.id !== id; });
    if (id === 'subPri' || id === 'subRep') { sortRequests(); commit(); }
  }
  $$('.tab.sub').forEach(function (b) { b.addEventListener('click', function () { selectSub(b.getAttribute('data-sub')); }); });

  // ------------------------------------------------------------------ dashboard rendering
  var pendingDelete = null, editingId = null, highlightId = null;

  function renderTiles() {
    var rs = store.requests, f = 0, p = 0, pe = 0, people = 0, left = 0;
    var needLeft = [0, 0, 0, 0];
    rs.forEach(function (r) {
      var st = getStatus(r); if (st === 'Fulfilled') f++; else if (st === 'Partial') p++; else pe++;
      people += r.population;
      for (var k = 0; k < 4; k++) { var d = Math.max(0, r.need[k] - r.given[k]); needLeft[k] += d; left += d; }
    });
    var n = rs.length || 1;
    var bars = '';
    for (var k = 0; k < 4; k++) {
      var cover = needLeft[k] === 0 ? 100 : Math.min(100, Math.round(store.stock[k] / needLeft[k] * 100));
      bars += '<div><span>' + NAMES[k] + '</span><span class="bar"><i style="width:' + cover + '%"></i></span><span>' + cover + '%</span></div>';
    }
    $('#tiles').innerHTML =
      '<div class="tile"><small>Requests</small><b>' + rs.length + '</b><div class="mix" title="Fulfilled, partial, pending">' +
      '<i style="width:' + f / n * 100 + '%;background:var(--low)"></i><i style="width:' + p / n * 100 + '%;background:var(--water)"></i><i style="width:' + pe / n * 100 + '%;background:#9db0a8"></i></div>' +
      '<small style="margin-top:6px">' + f + ' fulfilled · ' + p + ' partial · ' + pe + ' pending</small></div>' +
      '<div class="tile"><small>People affected</small><b>' + num(people) + '</b><small>across all requests</small></div>' +
      '<div class="tile"><small>Units still needed</small><b>' + num(left) + '</b><small>food, water, medicine and shelter combined</small></div>' +
      '<div class="tile"><small>Stock covers remaining need</small><div class="stockbars">' + bars + '</div></div>';
  }

  function sevClass(s) { return 'sev sev' + Math.min(5, Math.max(1, s)); }
  function statusPill(st) { return '<span class="pill ' + (st === 'Fulfilled' ? 'full' : st === 'Partial' ? 'partial' : 'pending') + '">' + st + '</span>'; }

  function renderRequests() {
    var body = $('#reqBody');
    if (!store.requests.length) { body.innerHTML = '<tr><td colspan="9" class="empty">No requests yet. Choose "Add request" to create one.</td></tr>'; return; }
    body.innerHTML = store.requests.map(function (r) {
      var sc = scoreOf(r), b = band(sc);
      var actions = pendingDelete === r.id
        ? '<span class="confirm">Delete this request? <button class="btn btn-sm btn-dark" data-act="yes">Yes</button><button class="btn btn-sm btn-line" data-act="no">No</button></span>'
        : '<div class="actions"><button class="btn btn-line btn-sm" data-act="edit"><svg class="i"><use href="#i-edit"/></svg> Edit</button><button class="btn btn-line btn-sm" data-act="del"><svg class="i"><use href="#i-trash"/></svg> Delete</button></div>';
      return '<tr data-id="' + r.id + '"' + (highlightId === r.id ? ' class="hit"' : '') + '>' +
        '<td class="mono">' + r.id + '</td><td>' + esc(r.area) + '</td>' +
        '<td><span class="' + sevClass(r.severity) + '">' + r.severity + '</span></td>' +
        '<td>' + num(r.population) + '</td>' +
        '<td><div class="sbar"><span>' + sc.toFixed(1) + '</span><i style="--w:' + (sc / 200 * 100) + '%;--c:' + b.c + '"></i></div></td>' +
        '<td>' + statusPill(getStatus(r)) + '</td>' +
        '<td class="nums">' + r.need.join(' / ') + '</td><td class="nums">' + r.given.join(' / ') + '</td>' +
        '<td>' + actions + '</td></tr>';
    }).join('');
  }

  function renderRank() {
    var el = $('#rankList');
    if (!store.requests.length) { el.innerHTML = '<div class="empty">No requests yet.</div>'; return; }
    el.innerHTML = store.requests.map(function (r, i) {
      var sc = scoreOf(r), b = band(sc);
      return '<div class="rank" style="--c:' + b.c + '"><div class="n">' + (i + 1) + '</div><div><b>' + esc(r.area) + '</b><small>ID ' + r.id + ' · ' +
        num(r.population) + ' people · severity ' + r.severity + ' · </small>' + statusPill(getStatus(r)) + '</div>' +
        '<div class="sc" style="color:' + b.c + '">' + sc.toFixed(1) + '<br><span class="pill ' + b.k + '">' + b.label + '</span></div></div>';
    }).join('');
  }

  function renderStock() {
    var needLeft = [0, 0, 0, 0];
    store.requests.forEach(function (r) { for (var k = 0; k < 4; k++) needLeft[k] += Math.max(0, r.need[k] - r.given[k]); });
    $('#stockGrid').innerHTML = NAMES.map(function (nm, k) {
      return '<div class="stockcard" data-k="' + k + '"><h4>' + nm + '</h4><span class="big">' + num(store.stock[k]) + '</span><small>' + UNITS[k] + ' in stock · ' + num(needLeft[k]) + ' still needed</small>' +
        '<div class="row"><label class="sr" for="inv' + k + '">Units of ' + nm + '</label><input type="text" id="inv' + k + '" inputmode="numeric" placeholder="Units"></div>' +
        '<div class="row2"><button class="btn btn-sm btn-dark" data-inv="add">Add</button><button class="btn btn-sm btn-line" data-inv="remove">Remove</button><button class="btn btn-sm btn-line" data-inv="set">Set</button></div></div>';
    }).join('');
  }

  function renderReport() { $('#reportBox').textContent = store.requests.length ? reportText() : 'No requests yet. Nothing to report.'; }

  function renderAll() { renderTiles(); renderRequests(); renderRank(); renderStock(); renderReport(); renderMessages(); }
  function commit() { saveStore(); renderAll(); if (linked) writeLinked(); }


  // ------------------------------------------------------------------ activity log
  var LOGKEY = 'reliefLogV1', activity = [];
  function loadLog() { try { var a = JSON.parse(localStorage.getItem(LOGKEY) || '[]'); if (Array.isArray(a)) activity = a.slice(0, 60); } catch (e) { activity = []; } }
  function logEvent(text) {
    var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; };
    activity.unshift({ t: p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()), m: text });
    activity = activity.slice(0, 60);
    try { localStorage.setItem(LOGKEY, JSON.stringify(activity)); } catch (e) { /* ignore */ }
    renderActivity();
  }
  function renderActivity() {
    var el = $('#activity');
    el.innerHTML = activity.length ? activity.map(function (a) { return '<li><time>' + esc(a.t) + '</time><span>' + esc(a.m) + '</span></li>'; }).join('')
      : '<li><span class="empty">Nothing yet. Add, edit, allocate or save a file and it will be listed here.</span></li>';
  }
  $('#clearLog').addEventListener('click', function () { activity = []; try { localStorage.removeItem(LOGKEY); } catch (e) { /* ignore */ } renderActivity(); });

  // ------------------------------------------------------------------ file handling (plain text files)
  function requestsToText() {
    return store.requests.map(function (r) { return r.id + '\n' + r.area + '\n' + r.severity + ' ' + r.population + ' ' + r.need.join(' ') + ' ' + r.given.join(' ') + '\n'; }).join('');
  }
  function inventoryToText() { return store.stock.join('\n') + '\n'; }
  function parseRequests(text) {
    var lines = text.replace(/\r/g, '').split('\n'), out = [], warn = '', i = 0;
    while (i < lines.length && out.length < MAX) {
      if (lines[i].trim() === '') { i++; continue; }
      var id = Number(lines[i].trim()), area = lines[i + 1], nums = (lines[i + 2] || '').trim().split(/\s+/).map(Number);
      var okRec = Number.isInteger(id) && id > 0 && typeof area === 'string' && area.trim() !== '' && nums.length === 10 &&
        nums.every(function (n) { return Number.isInteger(n) && n >= 0; }) && nums[0] >= 1 && nums[0] <= 5 && nums[1] >= 1;
      if (!okRec) { warn = 'Warning: damaged record near line ' + (i + 1) + '. The rest of the file was ignored.'; break; }
      if (out.some(function (r) { return r.id === id; })) { warn = 'Warning: duplicate ID ' + id + ' skipped.'; i += 3; continue; }
      out.push({ id: id, area: area.trim(), severity: nums[0], population: nums[1], need: nums.slice(2, 6), given: nums.slice(6, 10) });
      i += 3;
    }
    return { list: out, warn: warn };
  }
  function parseInventory(text) {
    var parts = text.replace(/\r/g, '').split(/\s+/).filter(Boolean), vals = [], bad = false;
    for (var k = 0; k < 4; k++) { var n = Number(parts[k]); if (parts[k] === undefined || !Number.isInteger(n) || n < 0) { vals.push(0); bad = true; } else vals.push(n); }
    return { vals: vals, warn: bad ? 'Warning: inventory file is empty or damaged. Missing values set to zero.' : '' };
  }
  function saveFile(name, text) {
    var msg = $('#fileMsg');
    function viaDownload() {
      try {
        var a = document.createElement('a'), url = URL.createObjectURL(new Blob([text], { type: /\.json$/.test(name) ? 'application/json' : 'text/plain' }));
        a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        setMsg(msg, name + ' saved to your Downloads folder.', true); logEvent('Saved ' + name + ' (' + text.split('\n').length + ' lines)');
      } catch (e) { setMsg(msg, 'This view blocks file saving. Open the published site in a normal browser tab, or use "Copy report".', false); }
    }
    if (window.showSaveFilePicker) {
      window.showSaveFilePicker({ suggestedName: name, types: /\.json$/.test(name) ? [{ description: 'JSON file', accept: { 'application/json': ['.json'] } }] : [{ description: 'Text file', accept: { 'text/plain': ['.txt'] } }] })
        .then(function (h) { return h.createWritable().then(function (w) { return w.write(text).then(function () { return w.close(); }); }); })
        .then(function () { setMsg(msg, name + ' written to the file you chose.', true); logEvent('Saved ' + name + ' to disk'); })
        .catch(function (err) { if (err && err.name === 'AbortError') return; viaDownload(); });
    } else viaDownload();
  }
  $('#saveReq').addEventListener('click', function () { saveFile('requests.txt', requestsToText()); });
  $('#saveInv').addEventListener('click', function () { saveFile('inventory.txt', inventoryToText()); });
  $('#saveRep').addEventListener('click', function () { sortRequests(); commit(); saveFile('distribution_report.txt', reportText()); });


  // ------------------------------------------------------------------ messages from the contact form
  function getMsgs() { try { var a = JSON.parse(localStorage.getItem(MSGKEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function setMsgs(a) { try { localStorage.setItem(MSGKEY, JSON.stringify(a)); } catch (e) { /* ignore */ } }
  function renderMessages() {
    var el = $('#msgList'), list = getMsgs();
    $('#msgCount').textContent = list.length ? '(' + list.length + ')' : '';
    el.innerHTML = list.length ? list.map(function (m, i) {
      return '<li><div class="mhead"><b>' + esc(m.name) + '</b><span>' + esc(m.email) + '</span><time>' + esc(m.when) + '</time></div><p>' + esc(m.text) + '</p><button class="btn btn-line btn-sm" data-del="' + i + '" type="button">Delete</button></li>';
    }).join('') : '<li class="empty">No messages yet. Messages sent from the About page appear here.</li>';
  }
  $('#msgList').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-del]'); if (!b) return;
    var a = getMsgs(); a.splice(parseInt(b.getAttribute('data-del'), 10), 1); setMsgs(a); renderMessages(); logEvent('Deleted a message');
    if (linked) writeLinked();
  });
  $('#msgSave').addEventListener('click', function () {
    var t = getMsgs().map(function (m) { return m.when + ' | ' + m.name + ' <' + m.email + '>\n' + m.text + '\n'; }).join('\n');
    saveFile('messages.txt', t || 'No messages.\n');
  });

  // ------------------------------------------------------------------ one data file: link it once, every change is written to it
  function snapshot() {
    return JSON.stringify({ app: 'rahat', version: 1, saved: new Date().toISOString(), requests: store.requests, stock: store.stock, messages: getMsgs() }, null, 2);
  }
  function linkStatus(text, ok) { var el = $('#linkStatus'); el.className = 'msg ' + (ok ? 'ok' : 'bad'); el.textContent = text; }
  function writeLinked() {
    if (!linked) return;
    linked.createWritable().then(function (w) { return w.write(snapshot()).then(function () { return w.close(); }); })
      .then(function () { linkStatus('Linked file updated at ' + new Date().toLocaleTimeString() + '.', true); })
      .catch(function () { linkStatus('Could not write to the linked file. Link it again.', false); linked = null; $('#unlinkFile').hidden = true; });
  }
  $('#linkFile').addEventListener('click', function () {
    if (!window.showSaveFilePicker) { linkStatus('This browser cannot link a file. Use Save data file instead (works in every browser).', false); return; }
    window.showSaveFilePicker({ suggestedName: 'rahat-data.json', types: [{ description: 'Rahat data file', accept: { 'application/json': ['.json'] } }] })
      .then(function (h) { linked = h; $('#unlinkFile').hidden = false; logEvent('Linked data file ' + (h.name || '')); writeLinked(); })
      .catch(function (err) { if (!err || err.name !== 'AbortError') linkStatus('Could not link a file here. Use Save data file instead.', false); });
  });
  $('#unlinkFile').addEventListener('click', function () { linked = null; this.hidden = true; linkStatus('File unlinked. Changes are still saved in this browser.', true); });
  $('#saveJson').addEventListener('click', function () { saveFile('rahat-data.json', snapshot()); });

  function readFiles(files) {
    var msg = $('#fileMsg');
    Array.prototype.forEach.call(files, function (f) {
      if (f.size > 2000000) { setMsg(msg, f.name + ' is too large (limit 2 MB).', false); return; }
      var rd = new FileReader();
      rd.onload = function () {
        var text = String(rd.result), name = f.name.toLowerCase();
        if (text.trim().charAt(0) === '{') {
          var d = null; try { d = JSON.parse(text); } catch (e) { d = null; }
          if (!validData(d)) { setMsg(msg, f.name + ' is not a valid Rahat data file.', false); return; }
          store.requests = d.requests; store.stock = d.stock; pendingDelete = null;
          if (Array.isArray(d.messages)) setMsgs(d.messages);
          commit(); setMsg(msg, 'Loaded ' + d.requests.length + ' request(s), stock and messages from ' + f.name + '.', true); logEvent('Opened ' + f.name + ' (data file)');
        } else if (name.indexOf('inventory') !== -1) {
          var inv = parseInventory(text); store.stock = inv.vals; commit();
          setMsg(msg, 'Inventory loaded from ' + f.name + '.' + (inv.warn ? ' ' + inv.warn : ''), !inv.warn); logEvent('Opened ' + f.name + ' (inventory)');
        } else {
          var res = parseRequests(text);
          if (!res.list.length && res.warn) { setMsg(msg, res.warn, false); return; }
          store.requests = res.list; pendingDelete = null; commit();
          setMsg(msg, res.list.length + ' request(s) loaded from ' + f.name + '.' + (res.warn ? ' ' + res.warn : ''), !res.warn);
          logEvent('Opened ' + f.name + ' (' + res.list.length + ' requests)');
        }
      };
      rd.onerror = function () { setMsg(msg, 'Could not read ' + f.name + '.', false); };
      rd.readAsText(f);
    });
  }
  $('#openFile').addEventListener('change', function () { readFiles(this.files); this.value = ''; });
  var dz = $('#dropZone');
  ['dragenter', 'dragover'].forEach(function (ev) { dz.addEventListener(ev, function (e) { e.preventDefault(); dz.classList.add('over'); }); });
  ['dragleave', 'drop'].forEach(function (ev) { dz.addEventListener(ev, function (e) { e.preventDefault(); dz.classList.remove('over'); }); });
  dz.addEventListener('drop', function (e) { if (e.dataTransfer && e.dataTransfer.files.length) readFiles(e.dataTransfer.files); });
  dz.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#openFile').click(); } });

  // ------------------------------------------------------------------ dashboard actions
  var form = $('#reqForm');
  function setMsg(el, text, ok) { el.className = 'msg ' + (ok ? 'ok' : 'bad'); el.textContent = text; }
  function clearErrors() { $$('.err', form).forEach(function (e) { e.textContent = ''; }); $$('input', form).forEach(function (i) { i.classList.remove('bad'); }); $('#formMsg').textContent = ''; }
  function openForm(r) {
    editingId = r ? r.id : null;
    clearErrors();
    $('#formTitle').textContent = r ? 'Update request ' + r.id : 'Add new request';
    $('#fId').value = r ? r.id : ''; $('#fId').disabled = !!r;
    $('#fArea').value = r ? r.area : ''; $('#fSev').value = r ? r.severity : 3; $('#fPop').value = r ? r.population : '';
    for (var k = 0; k < 4; k++) $('#fN' + k).value = r ? r.need[k] : 0;
    form.hidden = false;
    (r ? $('#fArea') : $('#fId')).focus();
  }
  function closeForm() { form.hidden = true; editingId = null; }
  $('#btnAdd').addEventListener('click', function () { if (store.requests.length >= MAX) { setMsg($('#searchMsg'), 'Error: storage is full.', false); return; } openForm(null); });
  $('#formCancel').addEventListener('click', closeForm);

  function fieldErr(inputId, errId, msg) { $('#' + errId).textContent = msg; $('#' + inputId).classList.add('bad'); }
  form.addEventListener('submit', function (e) {
    e.preventDefault(); clearErrors();
    var ok = true, rec = { need: [], given: [0, 0, 0, 0] }, rr;
    if (editingId === null) {
      rr = parseWhole($('#fId').value.trim(), 1, 99999);
      if (!rr.ok) { fieldErr('fId', 'eId', 'Error: ' + rr.msg); ok = false; }
      else if (findById(rr.value) !== -1) { fieldErr('fId', 'eId', 'Error: this ID already exists. Try another.'); ok = false; }
      else rec.id = rr.value;
    } else rec.id = editingId;
    var area = $('#fArea').value.trim();
    if (!area) { fieldErr('fArea', 'eArea', 'Error: input cannot be empty.'); ok = false; } else rec.area = area.slice(0, 60);
    rec.severity = parseInt($('#fSev').value, 10);
    rr = parseWhole($('#fPop').value.trim(), 1, 10000000);
    if (!rr.ok) { fieldErr('fPop', 'ePop', 'Error: ' + rr.msg); ok = false; } else rec.population = rr.value;
    for (var k = 0; k < 4; k++) {
      rr = parseWhole($('#fN' + k).value.trim(), 0, 1000000);
      if (!rr.ok) { fieldErr('fN' + k, 'eN' + k, 'Error: ' + rr.msg); ok = false; } else rec.need.push(rr.value);
    }
    if (!ok) { setMsg($('#formMsg'), 'Please fix the highlighted fields.', false); return; }
    if (editingId === null) {
      store.requests.push(rec); commit(); closeForm(); logEvent('Added request ' + rec.id + ' (' + rec.area + ', score ' + scoreOf(rec).toFixed(1) + ')');
      setMsg($('#searchMsg'), 'Request added and saved. Priority score: ' + scoreOf(rec).toFixed(1), true);
    } else {
      var r = store.requests[findById(editingId)];
      r.area = rec.area; r.severity = rec.severity; r.population = rec.population; r.need = rec.need;
      commit(); closeForm(); setMsg($('#searchMsg'), 'Request updated and saved.', true); logEvent('Updated request ' + r.id + ' (' + r.area + ')');
    }
  });

  $('#reqBody').addEventListener('click', function (e) {
    var btn = e.target.closest('button[data-act]'); if (!btn) return;
    var id = parseInt(btn.closest('tr').getAttribute('data-id'), 10), act = btn.getAttribute('data-act');
    if (act === 'edit') { var i = findById(id); if (i !== -1) { openForm(store.requests[i]); form.scrollIntoView({ block: 'nearest' }); } }
    else if (act === 'del') { pendingDelete = id; renderRequests(); }
    else if (act === 'no') { pendingDelete = null; renderRequests(); setMsg($('#searchMsg'), 'Deletion cancelled.', true); }
    else if (act === 'yes') {
      var pos = findById(id); if (pos !== -1) { logEvent('Deleted request ' + id + ' (' + store.requests[pos].area + ')'); store.requests.splice(pos, 1); }
      pendingDelete = null; commit(); setMsg($('#searchMsg'), 'Request deleted and saved.', true);
    }
  });

  var hitTimer = null;
  $('#searchForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var rr = parseWhole($('#searchId').value.trim(), 1, 99999), msg = $('#searchMsg');
    highlightId = null;
    if (!rr.ok) { setMsg(msg, 'Error: ' + rr.msg, false); renderRequests(); return; }
    var pos = findById(rr.value);
    if (pos === -1) { setMsg(msg, 'No request found with ID ' + rr.value + '.', false); renderRequests(); return; }
    highlightId = rr.value; setMsg(msg, 'Found: ' + store.requests[pos].area + ' (ID ' + rr.value + ').', true);
    renderRequests();
    var row = $('tr[data-id="' + rr.value + '"]'); if (row) row.scrollIntoView({ block: 'nearest' });
    clearTimeout(hitTimer); hitTimer = setTimeout(function () { highlightId = null; renderRequests(); }, 4000);
  });

  $('#btnSort').addEventListener('click', function () { sortRequests(); commit(); });
  $('#btnAlloc').addEventListener('click', function () {
    var log = $('#allocLog');
    if (!store.requests.length) { log.textContent = 'No requests to serve.'; return; }
    var res = allocateResources(); commit(); logEvent('Allocation run: ' + res.served + ' request(s) served');
    log.textContent = '=== ALLOCATE RESOURCES ===\n' + allocText(res);
  });
  $('#btnReport').addEventListener('click', function () { sortRequests(); commit(); setMsg($('#repMsg'), 'Report refreshed.', true); });
  $('#btnCopyRep').addEventListener('click', function () { copyText(reportText(), $('#repMsg'), 'Report copied.'); });

  $('#stockGrid').addEventListener('click', function (e) {
    var btn = e.target.closest('button[data-inv]'); if (!btn) return;
    var card = btn.closest('.stockcard'), k = parseInt(card.getAttribute('data-k'), 10), act = btn.getAttribute('data-inv');
    var raw = $('#inv' + k).value.trim(), msg = $('#invMsg'), rr;
    if (act === 'add') rr = parseWhole(raw, 1, 1000000);
    else if (act === 'remove') { if (store.stock[k] === 0) { setMsg(msg, 'Nothing in stock to remove.', false); return; } rr = parseWhole(raw, 1, store.stock[k]); }
    else rr = parseWhole(raw, 0, 100000000);
    if (!rr.ok) { setMsg(msg, NAMES[k] + ': Error: ' + rr.msg, false); return; }
    if (act === 'add') store.stock[k] += rr.value; else if (act === 'remove') store.stock[k] -= rr.value; else store.stock[k] = rr.value;
    commit(); setMsg($('#invMsg'), 'Inventory updated and saved.', true); logEvent(NAMES[k] + ' stock ' + act + ' ' + rr.value + ' (now ' + store.stock[k] + ')');
  });

  $('#resetDemo').addEventListener('click', function () {
    resetStore(); pendingDelete = null; highlightId = null; closeForm(); commit(); logEvent('Sample data restored');
    $('#allocLog').textContent = 'Press the button to run an allocation. Results appear here.';
    setMsg($('#searchMsg'), 'Sample data restored.', true);
  });

  // ------------------------------------------------------------------ start
  loadStore(); loadLog(); renderActivity();
  renderAll();
  selectSub('subReq');
})();
