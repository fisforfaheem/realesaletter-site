/* Welcome popup — opens once per browser session, 10s after this script runs.
   Which pages show it is decided server-side (components/promo/config.php),
   so there is no path list here. */
(function () {
  var overlay = document.getElementById('relpOverlay');
  if (!overlay) return;

  var DELAY_MS = 10000;
  var SCROLL_PCT = 0;            /* set to 35 to also open on scroll depth */

  var shown = false;
  try { shown = sessionStorage.getItem('relpShown') === '1'; } catch (e) {}
  if (shown) return;

  var opened = false;
  var lastFocus = null;

  /* Don't stack on top of the sign-in modal or the open mobile menu —
     wait until the visitor is done with them. */
  function busy() {
    return document.body.classList.contains('nav-open') ||
           !!document.querySelector('.authForm.show');
  }

  function visibleClose() {
    var btns = overlay.querySelectorAll('.relp-close');
    for (var i = 0; i < btns.length; i++) {
      if (btns[i].offsetParent !== null) return btns[i];
    }
    return null;
  }

  function openPopup() {
    if (opened) return;
    if (busy()) { setTimeout(openPopup, 2000); return; }
    opened = true;
    lastFocus = document.activeElement;
    overlay.classList.add('is-open');
    try { sessionStorage.setItem('relpShown', '1'); } catch (e) {}
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    document.body.classList.add('relp-open');
    var c = visibleClose();
    if (c) c.focus({ preventScroll: true });
    if (window.dataLayer) window.dataLayer.push({ event: 'rel_welcome_popup_open' });
  }

  function closePopup() {
    overlay.classList.remove('is-open');
    document.removeEventListener('keydown', onKey);
    document.body.style.overflow = '';
    document.body.classList.remove('relp-open');
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    if (window.dataLayer) window.dataLayer.push({ event: 'rel_welcome_popup_close' });
  }

  function onKey(e) { if (e.key === 'Escape') closePopup(); }

  var c1 = document.getElementById('relpClose1'); if (c1) c1.addEventListener('click', closePopup);
  var c2 = document.getElementById('relpClose2'); if (c2) c2.addEventListener('click', closePopup);
  /* No click-outside-to-close: only the × buttons (and Escape) dismiss it. */

  var ctas = overlay.querySelectorAll('.relp-cta');
  for (var j = 0; j < ctas.length; j++) {
    ctas[j].addEventListener('click', function () {
      if (window.dataLayer) window.dataLayer.push({ event: 'rel_welcome_popup_cta' });
    });
  }

  setTimeout(openPopup, DELAY_MS);

  if (SCROLL_PCT > 0) {
    window.addEventListener('scroll', function onScroll() {
      var h = document.documentElement;
      var pct = h.scrollTop / (h.scrollHeight - h.clientHeight) * 100;
      if (pct >= SCROLL_PCT) { openPopup(); window.removeEventListener('scroll', onScroll); }
    }, { passive: true });
  }
})();
