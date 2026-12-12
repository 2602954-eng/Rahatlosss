/* Shared behaviour for every page: menu, photo fallback, technology filter, gallery filter and viewer. */
(function () {
  'use strict';
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  // mobile menu
  var toggle = $('#navToggle'), list = $('#navList');
  if (toggle && list) {
    toggle.addEventListener('click', function () {
      var open = list.classList.toggle('open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  // real photos from /images replace the drawn illustration; if a file is missing the image is removed
  $$('img[data-photo]').forEach(function (img) {
    function drop() { img.remove(); }
    img.addEventListener('error', drop);
    if (img.complete && img.naturalWidth === 0) drop();
  });

  // technologies page: filter by phase
  var techBtns = $$('[data-filter]');
  if (techBtns.length) {
    techBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        var f = b.getAttribute('data-filter'), shown = 0;
        techBtns.forEach(function (x) { x.classList.toggle('active', x === b); });
        $$('.tech').forEach(function (c) {
          var ok = f === 'all' || c.getAttribute('data-phase') === f;
          c.hidden = !ok; if (ok) shown++;
        });
        $('#filterMsg').textContent = 'Showing ' + (f === 'all' ? 'all ' : '') + shown + (f === 'all' ? '' : ' of 8');
      });
    });
    // open a card that was linked to, even if filtered out
    if (location.hash) { var t = $(location.hash); if (t && t.classList.contains('tech')) t.scrollIntoView(); }
  }

  // gallery: filter + viewer
  var gBtns = $$('[data-gfilter]');
  if (gBtns.length) {
    gBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        var f = b.getAttribute('data-gfilter');
        gBtns.forEach(function (x) { x.classList.toggle('active', x === b); });
        $$('.gitem').forEach(function (g) { g.hidden = !(f === 'all' || g.getAttribute('data-cat') === f); });
      });
    });
    var box = $('#lightbox'), body = $('#lbBody'), cap = $('#lbCap'), last = null;
    function openBox(fig) {
      last = fig;
      var slot = $('.slot', fig).cloneNode(true);
      body.innerHTML = ''; body.appendChild(slot);
      cap.textContent = $('figcaption b', fig).textContent + '. ' + $('figcaption span', fig).textContent;
      box.hidden = false; $('#lbClose').focus();
    }
    function closeBox() { box.hidden = true; body.innerHTML = ''; if (last) last.focus(); }
    $$('.gitem').forEach(function (g) {
      g.addEventListener('click', function () { openBox(g); });
      g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openBox(g); } });
    });
    $('#lbClose').addEventListener('click', closeBox);
    box.addEventListener('click', function (e) { if (e.target === box) closeBox(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !box.hidden) closeBox(); });
  }
})();
