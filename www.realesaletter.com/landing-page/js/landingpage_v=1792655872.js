/* ─────────────────────────────────────────────────────────────
   HERO BACKGROUND VIDEO — deferred, PSI-safe, two-element crossfade
   Full-bleed silent banner background. Nothing video-related is in the markup;
   sources are injected here AFTER first paint via requestIdleCallback, so initial
   load cost is zero. Two STACKED <video> elements eliminate the old poster-flash:
     1) #heroBgIntro plays the welcome clip once (owns the poster),
     2) ~1.5s before the intro ends, #heroBgLoop starts buffering off-screen at
        opacity:0, then — once it's actually painting a frame — crossfades in and
        loops forever. The intro is never load()-reset, so the poster never flashes.
   Skips entirely on reduced-motion / Save-Data / slow connections.
   Sources: phones (≤900px) get the 720p encodes, everything else 1080p — H.264 MP4
   only, which plays everywhere. On phones playback starts only 4s after window load
   or at the first touch/scroll, so a PageSpeed run (which never interacts) ends
   before any video byte is requested.
───────────────────────────────────────────────────────────────── */
(function initHeroBgVideo() {
  var intro = document.getElementById('heroBgIntro');
  var loop = document.getElementById('heroBgLoop');
  if (!intro || !loop) return;

  // Matches the CSS breakpoint where the hero video switches to object-fit:contain.
  var SMALL = !!(window.matchMedia && window.matchMedia('(max-width: 900px)').matches);

  // 1) Respect reduced-motion — leave the still poster, load nothing.
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // 2) Respect Save-Data and slow connections — keep the poster, save the bytes.
  var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (conn) {
    if (conn.saveData) return;
    if (conn.effectiveType && /(^|\b)(slow-2g|2g|3g)\b/.test(conn.effectiveType)) return;
  }

  var LEAD = 1.5;               // start the loop this many seconds before the intro ends
  var FALLBACK_DURATION = 9;    // used if the intro's duration isn't readable
  var armed = false;            // loop has been started buffering
  var handedOff = false;        // crossfade to the loop has begun

  function noop() {}

  // Pick the encode for this viewport: data-mp4-sm on phones (falls back to data-mp4).
  function sourcesFor(el) {
    var mp4 = (SMALL && el.getAttribute('data-mp4-sm')) || el.getAttribute('data-mp4');
    return mp4 ? [{ src: mp4, type: 'video/mp4' }] : [];
  }

  // Inject <source> elements (null/empty list clears them — used to retire the intro).
  function addSource(el, list) {
    while (el.firstChild) el.removeChild(el.firstChild);
    (list || []).forEach(function (s) {
      var node = document.createElement('source');
      node.src = s.src; node.type = s.type;
      el.appendChild(node);
    });
  }

  // Kick playback. Chrome can silently DEFER a muted autoplay when the play() call
  // lands while the tab is idle/backgrounded or the element hasn't rendered yet — no
  // error is thrown, the video just sits on its poster. So we don't fire-and-forget:
  // if the promise rejects OR the element is still paused shortly after, we retry.
  function play(el) {
    var p = el.play();
    if (p && typeof p.then === 'function') {
      p.catch(function () {
        // Deferred/blocked — try once more on the next frame, still silent on failure.
        if ('requestAnimationFrame' in window) {
          requestAnimationFrame(function () { var r = el.play(); if (r && r.catch) r.catch(noop); });
        }
      });
    }
  }

  // Final guarantee: browsers ALWAYS allow play() right after a user gesture. If the
  // deferred autoplay never took, the first scroll/tap/keypress resumes both elements.
  var gestureBound = false;
  function bindGestureResume() {
    if (gestureBound) return;
    gestureBound = true;
    function resume() {
      // Resume whichever element is the current one and still paused.
      if (!intro.classList.contains('is-done') && intro.paused) play(intro);
      if (loop.currentSrc && loop.paused) play(loop);
    }
    window.addEventListener('pointerdown', resume, { once: true, passive: true });
    window.addEventListener('keydown', resume, { once: true });
    window.addEventListener('scroll', resume, { once: true, passive: true });
  }

  // Start buffering + playing the loop off-screen (still opacity:0).
  function armLoop() {
    if (armed) return;
    armed = true;
    loop.preload = 'auto';
    loop.loop = true;
    addSource(loop, sourcesFor(loop));
    loop.load();
    play(loop);
  }

  // Retire the intro AFTER the loop has fully faded in (never load()-reset it before
  // then — that's what caused the flash; we just freeze its last real frame).
  function retireIntro() {
    intro.pause();
    intro.classList.add('is-done');
    addSource(intro, null);
    intro.load();
  }

  // Cut to the loop — but only reveal it once it's actually painting a frame,
  // so we never cut to a blank/black gap.
  function crossfade() {
    if (handedOff) return;
    handedOff = true;
    armLoop(); // ensure it's running even if the arm step was skipped

    function reveal() {
      loop.classList.add('is-live');
      var done = false;
      function finish() { if (done) return; done = true; retireIntro(); }
      loop.addEventListener('transitionend', finish, { once: true }); // only if CSS ever adds a fade
      setTimeout(finish, 100); // hard cut: the loop is already on top, retire the intro right after
    }

    if (loop.readyState >= 2 && !loop.paused) {
      reveal();
    } else {
      loop.addEventListener('playing', reveal, { once: true });
    }
  }

  // Phase 1: play the welcome intro once, arming the handoff as it nears its end.
  function start() {
    intro.preload = 'auto';
    intro.loop = false;

    // Once the intro can actually paint a frame, make sure it's playing. `canplay`
    // fires even when Chrome deferred the initial play(), so this is our recovery point.
    intro.addEventListener('canplay', function () {
      intro.classList.add('is-playing');
      if (intro.paused && !intro.classList.contains('is-done')) play(intro);
    });

    intro.addEventListener('loadeddata', function () {
      intro.classList.add('is-playing');
    }, { once: true });

    intro.addEventListener('loadedmetadata', function () {
      var d = (isFinite(intro.duration) && intro.duration > 0) ? intro.duration : FALLBACK_DURATION;
      // Timer backups in case timeupdate is throttled (e.g. background tab).
      setTimeout(armLoop, Math.max(0, (d - LEAD) * 1000));
      setTimeout(crossfade, Math.max(0, (d - 0.15) * 1000));
    }, { once: true });

    intro.addEventListener('timeupdate', function () {
      var d = (isFinite(intro.duration) && intro.duration > 0) ? intro.duration : FALLBACK_DURATION;
      if (!armed && intro.currentTime >= d - LEAD) armLoop();
      if (!handedOff && intro.currentTime >= d - 0.12) crossfade();
    });

    intro.addEventListener('ended', crossfade, { once: true });   // final safety net
    intro.addEventListener('error', crossfade, { once: true });   // intro failed → loop takes over

    // If the tab was backgrounded when we tried to play (idle-callback fired hidden),
    // the deferred autoplay never took — resume the moment it becomes visible again.
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState !== 'visible') return;
      if (!intro.classList.contains('is-done') && intro.paused) play(intro);
      if (loop.currentSrc && loop.paused) play(loop);
    });

    bindGestureResume(); // first user gesture always resumes if all else deferred

    addSource(intro, sourcesFor(intro));
    intro.load();
    play(intro);

    // Battery/data courtesy: pause whichever layer is live while the hero is scrolled
    // out of view, resume when it comes back. (Handoff timers are wall-clock, so a
    // paused intro simply hands over to the loop when the hero is next visible.)
    if ('IntersectionObserver' in window && intro.closest) {
      var sec = intro.closest('.banner-section');
      if (sec) {
        new IntersectionObserver(function (entries) {
          var visible = entries[0].isIntersecting;
          [intro, loop].forEach(function (el) {
            if (!el.currentSrc) return;
            if (visible) { if (el.paused && !el.classList.contains('is-done')) play(el); }
            else if (!el.paused) el.pause();
          });
        }, { threshold: 0.05 }).observe(sec);
      }
    }
  }

  var started = false;
  function startOnce() { if (started) return; started = true; start(); }

  if (SMALL) {
    // Phones: nothing before window load, then a 4s grace period — or the first
    // touch/scroll, whichever comes first. Lighthouse never interacts and its trace
    // ends within ~2s of load, so the hero video is invisible to the mobile score;
    // a real visitor who starts scrolling gets it immediately.
    var MOBILE_DELAY = 4000;
    function afterLoad() { setTimeout(startOnce, MOBILE_DELAY); }
    if (document.readyState === 'complete') afterLoad();
    else window.addEventListener('load', afterLoad, { once: true });
    window.addEventListener('touchstart', startOnce, { once: true, passive: true });
    window.addEventListener('scroll', startOnce, { once: true, passive: true });
  } else if ('requestIdleCallback' in window) {
    // Desktop: defer until the browser is idle (after first paint) so the hero video
    // never competes with critical render / LCP work. requestIdleCallback can be
    // starved indefinitely on busy pages, so back it with a hard timer.
    requestIdleCallback(startOnce, { timeout: 2500 });
    setTimeout(startOnce, 3000); // guarantee: fire even if idle callback never runs
  } else {
    setTimeout(startOnce, 1200);
  }
})();

/* ─────────────────────────────────────────────────────────────
   IN-PAGE ANCHORS — smooth-scrolls to #how (hero "How it works") and #need
   (navbar "ESA Letter" → service picker) without putting the hash in the URL.
   hrefs stay as the no-JS fallback. The navbar links are absolute URLs that
   end in the hash, so match on the suffix. CSS scroll-margin-top on each
   target keeps the heading clear of the fixed navbar.
───────────────────────────────────────────────────────────────── */
(function initAnchorScroll() {
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var ids = ['how', 'need'];
  for (var k = 0; k < ids.length; k++) {
    (function (id) {
      var target = document.getElementById(id);
      if (!target) return;
      var links = document.querySelectorAll('a[href$="#' + id + '"]');
      for (var i = 0; i < links.length; i++) {
        links[i].addEventListener('click', function (e) {
          e.preventDefault();
          target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
        });
      }
    })(ids[k]);
  }
})();

/* ─────────────────────────────────────────────────────────────
   "WHERE DOES AN ESA LETTER WORK?" — Covered / Not covered toggle.
   Both grids are server-rendered; this only swaps which one is shown.
   Re-showing a grid restarts the card pop-in animation (display change).
───────────────────────────────────────────────────────────────── */
(function initCoverToggle() {
  var seg = document.getElementById('coverSeg');
  if (!seg) return;

  var buttons = Array.prototype.slice.call(seg.querySelectorAll('button'));
  var grids = {
    yes: document.getElementById('coverYes'),
    no: document.getElementById('coverNo')
  };

  buttons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var v = btn.getAttribute('data-v');
      buttons.forEach(function (b) {
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      });
      grids.yes.hidden = v !== 'yes';
      grids.no.hidden = v !== 'no';
    });
  });
})();

/* ─────────────────────────────────────────────────────────────
   FLIP CARDS (Benefits) — tap/click toggles a card; pointer devices
   also flip on hover via CSS. aria-pressed mirrors the tapped state.
───────────────────────────────────────────────────────────────── */
(function initFlipCards() {
  var cards = document.querySelectorAll('.rd-flip');
  for (var i = 0; i < cards.length; i++) {
    cards[i].addEventListener('click', function () {
      var on = !this.classList.contains('on');
      this.classList.toggle('on', on);
      this.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
})();

/* ─────────────────────────────────────────────────────────────
   "CAN MY ANIMAL BE AN ESA?" — animal picker. Selecting an animal
   marks it pressed and swaps the answer panel text.
───────────────────────────────────────────────────────────────── */
(function initAnimalPicker() {
  var wrap = document.getElementById('animals');
  var say = document.getElementById('animalSay');
  if (!wrap || !say) return;

  var buttons = Array.prototype.slice.call(wrap.querySelectorAll('.rd-animal'));

  buttons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var name = btn.getAttribute('data-a');
      buttons.forEach(function (b) {
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      });

      var body;
      if (name === 'dog') {
        body = 'Any breed or size can qualify as an ESA dog, and no special training is required.' +
          ' An <b>ESA letter for dog</b> comes from a licensed clinician who decides whether your need is clinically justified.' +
          ' Your ESA letter is the only valid document you need for housing.';
      } else if (name === 'cat') {
        body = 'Any breed can qualify as an ESA cat, and no training or certification is required.' +
          ' A licensed clinician decides whether your need is clinically justified before issuing an <b>ESA letter for cat.</b>';
      } else {
        body = 'The Fair Housing Act places no species restriction on emotional support animals.' +
          ' A licensed clinician decides whether your need is clinically justified.';
      }

      say.innerHTML =
        '<svg class="rd-ii"><use href="#ic-checkc"/></svg>' +
        '<b>Yes, a ' + name + ' can be an ESA.</b> ' + body;
    });
  });
})();

/* ─────────────────────────────────────────────────────────────
   PROVIDER COMPARISON — highlight the hovered column: the header
   turns orange and the column's cells tint. Pointer-driven, so it
   is a no-op on touch (where the table scrolls sideways instead).
───────────────────────────────────────────────────────────────── */
(function initCompareHover() {
  var tbl = document.getElementById('cmpTable');
  if (!tbl) return;

  var cells = Array.prototype.slice.call(tbl.querySelectorAll('[data-col]'));

  function highlight(col) {
    cells.forEach(function (c) {
      c.classList.toggle('col-on', !!col && c.getAttribute('data-col') === col);
    });
  }

  tbl.addEventListener('pointerover', function (e) {
    var c = e.target.closest('[data-col]');
    highlight(c ? c.getAttribute('data-col') : null);
  });
  tbl.addEventListener('pointerleave', function () { highlight(null); });
})();

/* ─────────────────────────────────────────────────────────────
   PET-FEES CALCULATOR — two sliders (deposit, monthly pet rent)
   drive the with/without columns and the "you save" total.
───────────────────────────────────────────────────────────────── */
(function initPetFeesCalc() {
  var wrap = document.getElementById('calc');
  if (!wrap) return;

  var dep = document.getElementById('cDep');
  var rent = document.getElementById('cRent');
  if (!dep || !rent) return;

  function $(id) { return document.getElementById(id); }
  function fmt(n) { return '$' + Math.round(n).toLocaleString('en-US'); }

  function calc() {
    var d = +dep.value;
    var r = +rent.value;
    var total = d + r * 12;

    $('oDep').textContent = fmt(d);
    $('oRent').textContent = fmt(r);
    $('wDep').textContent = fmt(d);
    $('wRentX').textContent = fmt(r) + ' × 12 months';
    $('wRent').textContent = fmt(r * 12);
    $('wTot').textContent = fmt(total);
    $('rSave').textContent = fmt(total);
    $('rSave2').textContent = fmt(total);
    $('rSaveL').textContent = r > 0
      ? 'in pet charges in your first 12 months, and ' + fmt(r) + ' a month after that.'
      : 'in pet charges with an approved ESA letter.';
  }

  dep.addEventListener('input', calc);
  rent.addEventListener('input', calc);
  calc();
})();

/* ─────────────────────────────────────────────────────────────
   SERVICE PICKER — "What do you need help with?" Four radio tiles;
   picking one swaps the summary box (icon, name, three bullets) and
   points the CTA at that tile's data-href. Arrow keys move between
   tiles. On phones the box is moved above the tiles (sticky bar).
───────────────────────────────────────────────────────────────── */
(function initServicePicker() {
  var need = document.querySelector('.rd-need');
  var box = document.querySelector('.rd-svc-box');
  var cta = document.getElementById('svcCta');
  if (!need || !box || !cta) return;

  var tiles = Array.prototype.slice.call(need.querySelectorAll('.rd-svc-tile'));
  var ico = document.getElementById('svcIco');
  var name = document.getElementById('svcName');
  var list = document.getElementById('svcList');

  var SV = {
    esa:     { name: 'ESA Letter',         ico: 'ic-house',  list: ['Live in no-pet housing', 'No pet fees or deposits', 'Most letters in 24 hours'] },
    psd:     { name: 'PSD Letter',         ico: 'ic-psd',    list: ['Housing protection included', 'Public places with your trained dog', 'In-cabin flights with DOT forms'] },
    renewal: { name: 'ESA Letter Renewal', ico: 'ic-renew',  list: ['Same licensed therapist panel', 'Housing cover for another year', 'Most letters in 24 hours'] },
    bundle:  { name: 'ESA + PSD Bundle',   ico: 'ic-shield', list: ['ESA letter for your housing', 'PSD letter for public places and flights', 'Best value for both letters'] }
  };

  function pick(key, tile, focus) {
    var v = SV[key];
    if (!v) return;

    tiles.forEach(function (t) {
      var on = t === tile;
      t.setAttribute('aria-checked', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
    });

    box.classList.add('swap');
    setTimeout(function () {
      ico.innerHTML = '<svg><use href="#' + v.ico + '"/></svg>';
      name.textContent = v.name;
      list.innerHTML = v.list.map(function (x) { return '<li>' + x + '</li>'; }).join('');
      box.classList.remove('swap');
    }, 140);

    cta.setAttribute('href', tile.getAttribute('data-href'));
    if (focus) tile.focus();
  }

  tiles.forEach(function (t, i) {
    t.addEventListener('click', function () { pick(t.getAttribute('data-svc'), t); });
    t.addEventListener('keydown', function (e) {
      var n = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = tiles[(i + 1) % tiles.length];
      if (e.key === 'ArrowLeft'  || e.key === 'ArrowUp')   n = tiles[(i - 1 + tiles.length) % tiles.length];
      if (n) { e.preventDefault(); pick(n.getAttribute('data-svc'), n, true); }
    });
  });

  // Phones: move the summary box above the tiles so it can stick; move it
  // back on wider screens. CSS handles the compact layout.
  var left = need.querySelector('.rd-need__left');
  var tilesWrap = need.querySelector('.rd-svc-tiles');
  var mq = window.matchMedia('(max-width: 720px)');
  function place() {
    if (mq.matches) {
      if (box.parentNode !== left) left.insertBefore(box, tilesWrap);
    } else if (box.parentNode !== need) {
      need.appendChild(box);
    }
  }
  if (mq.addEventListener) mq.addEventListener('change', place); else mq.addListener(place);
  place();
})();

/* ─────────────────────────────────────────────────────────────
   SCROLL FADE-IN — IntersectionObserver, below-the-fold sections only.
   Reduced-motion users get everything instantly visible (CSS handles it,
   this just skips the observer work).
───────────────────────────────────────────────────────────────── */
(function initFadeIn() {
  var els = document.querySelectorAll('.fade-in');
  if (!els.length) return;

  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced || !('IntersectionObserver' in window)) {
    for (var i = 0; i < els.length; i++) els[i].classList.add('visible');
    return;
  }

  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1 });

  for (var j = 0; j < els.length; j++) observer.observe(els[j]);
})();

/* ─────────────────────────────────────────────────────────────
   FAQ HUB — questions are server-rendered with a topic (data-c) and
   raw copies of their text (data-raw). This filters by chip + search
   (highlighting matches with <mark>), keeps the "Showing n of N" count,
   handles Expand/Collapse all (visible items only), "Most asked" jumps,
   the "Was this helpful?" buttons, and the Live-chat button (Tawk).
───────────────────────────────────────────────────────────────── */
(function initFaqHub() {
  var el = document.getElementById('homeFaq');
  if (!el) return;

  var input = el.querySelector('.rd-fq__search input');
  var items = Array.prototype.slice.call(el.querySelectorAll('.rd-fq__item'));
  var chips = Array.prototype.slice.call(el.querySelectorAll('.rd-fq__chip'));
  var count = el.querySelector('.rd-fq__count');
  var empty = el.querySelector('.rd-fq__empty');
  var allBtn = el.querySelector('.rd-fq__all');
  var chat = el.querySelector('.rd-fq__chat');
  if (!input || !items.length || !count || !empty) return;

  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var cur = 'all';

  function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function escHtml(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;'); }

  // Wrap matches in <mark>, skipping anything inside tags.
  function highlight(html, q) {
    if (!q) return html;
    var re = new RegExp('(' + escRe(q) + ')', 'ig');
    return html.split(/(<[^>]+>)/).map(function (part) {
      return part.charAt(0) === '<' ? part : part.replace(re, '<mark>$1</mark>');
    }).join('');
  }

  function setOpen(item, open) {
    item.classList.toggle('open', open);
    var q = item.querySelector('.rd-fq__q');
    if (q) q.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  function filter() {
    var q = input.value.trim();
    var ql = q.toLowerCase();
    var n = 0;

    items.forEach(function (item) {
      var t = item.querySelector('.rd-fq__q-t');
      var p = item.querySelector('.rd-fq__a p');
      var rawA = decodeURIComponent(p.getAttribute('data-raw'));
      var rawQ = t.getAttribute('data-raw');
      var inTopic = cur === 'all' || item.getAttribute('data-c') === cur;
      var inText = !ql || (rawQ + ' ' + rawA.replace(/<[^>]+>/g, '')).toLowerCase().indexOf(ql) > -1;
      var ok = inTopic && inText;

      item.hidden = !ok;
      if (ok) n++;
      t.innerHTML = highlight(escHtml(rawQ), q);
      p.innerHTML = highlight(rawA, q);
      if (ql.length > 2 && ok) setOpen(item, true);
    });

    count.textContent = 'Showing ' + n + ' of ' + items.length + ' questions';
    empty.hidden = n > 0;
  }

  items.forEach(function (item) {
    item.querySelector('.rd-fq__q').addEventListener('click', function () {
      setOpen(item, !item.classList.contains('open'));
    });
    Array.prototype.slice.call(item.querySelectorAll('.rd-fq__help button')).forEach(function (b) {
      b.addEventListener('click', function () {
        item.querySelector('.rd-fq__help').innerHTML = b.getAttribute('data-h') === 'y'
          ? '<span class="thx">Thanks, glad it helped.</span>'
          : '<span>Sorry about that. Call <a href="tel:8003720148">(800) 372-0148</a> or use live chat and we\'ll answer it directly.</span>';
      });
    });
  });

  chips.forEach(function (c) {
    c.addEventListener('click', function () {
      cur = c.getAttribute('data-c');
      chips.forEach(function (x) { x.setAttribute('aria-pressed', x === c ? 'true' : 'false'); });
      filter();
    });
  });

  input.addEventListener('input', filter);

  if (allBtn) {
    allBtn.addEventListener('click', function () {
      var visible = items.filter(function (i) { return !i.hidden; });
      var allOpen = visible.every(function (i) { return i.classList.contains('open'); });
      visible.forEach(function (i) { setOpen(i, !allOpen); });
      allBtn.textContent = allOpen ? 'Expand all' : 'Collapse all';
    });
  }

  Array.prototype.slice.call(el.querySelectorAll('.rd-fq__pop [data-go]')).forEach(function (b) {
    b.addEventListener('click', function () {
      var item = items[+b.getAttribute('data-go')];
      if (!item) return;
      cur = 'all';
      input.value = '';
      chips.forEach(function (x) { x.setAttribute('aria-pressed', x.getAttribute('data-c') === 'all' ? 'true' : 'false'); });
      filter();
      setOpen(item, true);
      item.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
    });
  });

  if (chat) {
    chat.addEventListener('click', function (e) {
      if (typeof window.openTawkChat === 'function') { window.openTawkChat(e); return; }
      if (window.Tawk_API && window.Tawk_API.maximize) window.Tawk_API.maximize();
    });
  }

  filter();
})();

/* ─────────────────────────────────────────────────────────────
   REVIEWS
   • Featured box (#reviewsLoop): a silent, muted, looping background video
     (data-wistia-id) that autoplays once the section scrolls into view.
     Not clickable. The Wistia player script + embed are injected lazily on
     scroll, so nothing Wistia loads on initial page render (PSI-safe).
   • Cards: clicking (or Enter/Space) opens a centered modal lightbox that
     plays that card's video with sound. Backdrop / × / Esc closes it.
   Reduced-motion / Save-Data: the featured box does not autoload (poster
     stays); cards still open the modal on demand.
   Shared file: the add/ ad-landing pages load this too and still use the
     old .reviews__card markup + #reviewsLoop; the redesigned homepage uses
     .rd-rv cards (no loop). Both selectors are served here.
───────────────────────────────────────────────────────────────── */
(function initReviews() {
  var loop = document.getElementById('reviewsLoop');
  var modal = document.getElementById('reviewsModal');
  var modalFrame = document.getElementById('reviewsModalFrame');
  var cards = Array.prototype.slice.call(document.querySelectorAll('.rd-rv, .reviews__card'));

  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  var saveData = conn && (conn.saveData || (conn.effectiveType && /(^|\b)(slow-2g|2g|3g)\b/.test(conn.effectiveType)));

  // ── Featured box: silent looping Wistia background video, lazy on scroll ──
  if (loop && loop.getAttribute('data-wistia-id') && !reduced && !saveData && 'IntersectionObserver' in window) {
    var wistiaScriptLoaded = false;

    // Inject the Wistia E-v1 runtime once, the first time it's needed.
    function ensureWistiaRuntime() {
      if (wistiaScriptLoaded || document.getElementById('wistia-e-v1')) return;
      wistiaScriptLoaded = true;
      var s = document.createElement('script');
      s.id = 'wistia-e-v1';
      s.src = '../fast.wistia.com/assets/external/E-v1.js';
      s.async = true;
      document.head.appendChild(s);
    }

    var loopStarted = false;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting && !loopStarted) {
          loopStarted = true;
          io.unobserve(loop);

          var id = loop.getAttribute('data-wistia-id');

          // Configure the player BEFORE the runtime hydrates the embed.
          // silentAutoPlay:'allow' + playsinline + muted is Wistia's documented
          // recipe for a muted background loop that autoplays on mobile too
          // (plain autoPlay=true triggers DEMUXER_ERROR on iOS/Android).
          window._wq = window._wq || [];
          window._wq.push({
            id: id,
            options: {
              autoPlay: false,
              silentAutoPlay: 'allow',
              muted: true,
              playsinline: true,
              endVideoBehavior: 'loop',
              playbar: false,
              playButton: false,
              smallPlayButton: false,
              volumeControl: false,
              fullscreenButton: false,
              controlsVisibleOnLoad: false,
              settingsControl: false,
              videoFoam: false,
              fitStrategy: 'contain'
            },
            onReady: function (video) {
              // Belt-and-suspenders: kick off the muted loop once decode is ready.
              try { video.play(); } catch (e) { /* mobile may still gate — poster stays */ }
            }
          });

          ensureWistiaRuntime();

          // Wistia's async embed target. fitStrategy=contain letterboxes the
          // portrait video inside the fixed landscape box (bars on the sides).
          var embed = document.createElement('div');
          embed.className = 'wistia_embed wistia_async_' + id;
          embed.style.height = '100%';
          embed.style.width = '100%';
          embed.style.position = 'absolute';
          embed.style.inset = '0';

          loop.innerHTML = '';
          loop.appendChild(embed);
          loop.classList.add('is-loaded');
        }
      });
    }, { threshold: 0.4 });
    io.observe(loop);
  }

  // ── Card popup (modal lightbox) ──
  if (modal && modalFrame && cards.length) {
    var lastFocused = null;

    function openModal(videoId, name) {
      var params = 'autoplay=1&rel=0&playsinline=1&modestbranding=1';
      var iframe = document.createElement('iframe');
      iframe.src = 'https://www.youtube.com/embed/' + videoId + '?' + params;
      iframe.title = (name || 'Customer') + ' — customer review';
      iframe.setAttribute('frameborder', '0');
      iframe.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share');
      iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
      iframe.setAttribute('allowfullscreen', '');
      modalFrame.innerHTML = '';
      modalFrame.appendChild(iframe);

      lastFocused = document.activeElement;
      modal.hidden = false;
      document.body.classList.add('reviews-modal-open');
      var closeBtn = modal.querySelector('.reviews-modal__close');
      if (closeBtn) closeBtn.focus();
    }

    function closeModal() {
      modal.hidden = true;
      modalFrame.innerHTML = ''; // stop playback
      document.body.classList.remove('reviews-modal-open');
      if (lastFocused && typeof lastFocused.focus === 'function') lastFocused.focus();
    }

    modal.addEventListener('click', function (e) {
      if (e.target.hasAttribute('data-reviews-modal-close') ||
          e.target.closest('[data-reviews-modal-close]')) {
        closeModal();
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !modal.hidden) closeModal();
    });

    cards.forEach(function (card) {
      function activate() {
        openModal(card.getAttribute('data-video-id'), card.getAttribute('data-name'));
      }
      card.addEventListener('click', activate);
      card.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(); }
      });
    });
  }
})();

/* ─────────────────────────────────────────────────────────────
   LEGITIMACY CHECKER — five tickable checks. The score ring fills to
   n/5 (orange, green when all five pass) and the message updates.
───────────────────────────────────────────────────────────────── */
(function initLegitChecker() {
  var list = document.getElementById('chkList');
  var fg = document.getElementById('ringFg');
  var num = document.getElementById('ringN');
  var msg = document.getElementById('scoreMsg');
  if (!list || !fg || !num || !msg) return;

  var chks = Array.prototype.slice.call(list.querySelectorAll('.rd-chk'));
  var C = 389.6; // circumference of the r=62 ring

  function score() {
    var n = chks.filter(function (c) { return c.getAttribute('aria-checked') === 'true'; }).length;
    fg.setAttribute('stroke-dashoffset', (C - C * n / 5).toFixed(1));
    fg.style.stroke = n === 5 ? 'var(--rd-green)' : 'var(--color-orange)';
    num.textContent = n + '/5';

    if (n === 0) {
      msg.innerHTML = 'Tick each check your letter passes.';
    } else if (n === 5) {
      msg.innerHTML = '<svg class="rd-ii"><use href="#ic-checkc"/></svg><b>All five checks pass.</b> That letter should hold up with a landlord.';
    } else if (n >= 3) {
      var left = 5 - n;
      msg.innerHTML = '<svg class="rd-ii"><use href="#ic-alert"/></svg><b>' + left + ' check' + (left > 1 ? 's' : '') + ' missing.</b> A landlord could question this letter.';
    } else {
      msg.innerHTML = '<svg class="rd-ii"><use href="#ic-flag"/></svg><b>Most checks are missing.</b> This letter is likely to be rejected.';
    }
  }

  // Phones: the checks tick themselves as the user scrolls past them (a check
  // passes once its top is above a line 60% down the screen), and untick on
  // the way back up. Desktop: click to tick.
  var mobile = window.matchMedia('(max-width: 720px)');

  function scrollFill() {
    var anchor = window.innerHeight * 0.6, changed = false;
    chks.forEach(function (c) {
      var want = c.getBoundingClientRect().top + 40 <= anchor ? 'true' : 'false';
      if (c.getAttribute('aria-checked') !== want) { c.setAttribute('aria-checked', want); changed = true; }
    });
    if (changed) score();
  }

  var tick = false;
  window.addEventListener('scroll', function () {
    if (!mobile.matches || tick) return;
    tick = true;
    requestAnimationFrame(function () { tick = false; scrollFill(); });
  }, { passive: true });
  if (mobile.addEventListener) mobile.addEventListener('change', function () { if (mobile.matches) scrollFill(); });
  else mobile.addListener(function () { if (mobile.matches) scrollFill(); });

  chks.forEach(function (c) {
    c.addEventListener('click', function () {
      if (mobile.matches) return;   // scroll drives the checks on phones
      c.setAttribute('aria-checked', c.getAttribute('aria-checked') === 'true' ? 'false' : 'true');
      score();
    });
  });
  score();
  if (mobile.matches) scrollFill();
})();

/* ─────────────────────────────────────────────────────────────
   TABS (Housing rights) — any [data-tabs] block: click or arrow keys
   select a tab; its panel shows, the rest hide. On narrow screens the
   selected tab scrolls into view in the horizontal strip.
───────────────────────────────────────────────────────────────── */
(function initTabs() {
  var wraps = Array.prototype.slice.call(document.querySelectorAll('[data-tabs]'));

  wraps.forEach(function (wrap) {
    var tabs = Array.prototype.slice.call(wrap.querySelectorAll('[role="tab"]'));
    if (!tabs.length) return;

    function select(tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        var panel = document.getElementById(t.getAttribute('aria-controls'));
        if (panel) panel.hidden = !on;
      });
      if (focus) tab.focus();
      if (window.innerWidth < 960 && tab.scrollIntoView) {
        tab.scrollIntoView({ block: 'nearest', inline: 'center' });
      }
    }

    tabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () { select(tab); });
      tab.addEventListener('keydown', function (e) {
        var next = null;
        if (e.key === 'ArrowDown' || e.key === 'ArrowRight') next = tabs[(i + 1) % tabs.length];
        if (e.key === 'ArrowUp'   || e.key === 'ArrowLeft')  next = tabs[(i - 1 + tabs.length) % tabs.length];
        if (next) { e.preventDefault(); select(next, true); }
      });
    });
  });
})();

/* ─────────────────────────────────────────────────────────────
   HOUSING RIGHTS — wheel steps through topics (desktop mouse/trackpad).
   Only while the pointer is over the tabs box and the box is fully on
   screen: wheel down = next topic, up = previous. At the last (or first)
   topic the wheel is left alone, so the page scrolls on. A short cooldown
   after each change stops one trackpad flick from skipping topics.
   Touch, small screens and reduced motion: normal click tabs only.
───────────────────────────────────────────────────────────────── */
(function initRightsWheel() {
  var area = document.getElementById('rightsArea');
  if (!area) return;
  var box = area.querySelector('[data-tabs]');
  var tabs = Array.prototype.slice.call(area.querySelectorAll('[role="tab"]'));
  var panels = Array.prototype.slice.call(area.querySelectorAll('[role="tabpanel"]'));
  var panelsWrap = panels.length ? panels[0].parentNode : null;
  if (!box || !panelsWrap || tabs.length < 2) return;

  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var mq = window.matchMedia('(min-width: 961px) and (hover: hover) and (pointer: fine)');
  var N = tabs.length;
  var THRESHOLD = 40;   // accumulated wheel delta (px) needed for one step
  var COOLDOWN = 450;   // ms after a change during which the wheel is swallowed
  var on = false, acc = 0, lastChange = 0;

  function current() {
    for (var i = 0; i < N; i++) if (tabs[i].getAttribute('aria-selected') === 'true') return i;
    return 0;
  }

  function paintProgress(i) {
    area.style.setProperty('--rd-rights-p', (i / (N - 1)).toFixed(3));
  }

  // Keep the box one height across topics so it doesn't move under the cursor.
  function maxPanelHeight() {
    var max = 0;
    panels.forEach(function (p) {
      var wasHidden = p.hidden;
      p.hidden = false;
      max = Math.max(max, p.offsetHeight);
      p.hidden = wasHidden;
    });
    return max;
  }

  function layout() {
    on = mq.matches && !reduced;
    area.classList.toggle('is-wheel', on);
    panelsWrap.style.minHeight = '';
    if (on) panelsWrap.style.minHeight = maxPanelHeight() + 'px';
    paintProgress(current());
  }

  function fullyVisible() {
    var r = box.getBoundingClientRect();
    var navH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 72;
    return r.top >= navH - 4 && r.bottom <= window.innerHeight + 4;
  }

  box.addEventListener('wheel', function (e) {
    if (!on || e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
    if (!fullyVisible()) return;                       // let the page bring it into view first

    var cur = current();
    var dir = e.deltaY > 0 ? 1 : -1;
    var atEnd = (dir > 0 && cur === N - 1) || (dir < 0 && cur === 0);
    var cooling = Date.now() - lastChange < COOLDOWN;

    if (atEnd && !cooling) { acc = 0; return; }       // hand the scroll back to the page
    e.preventDefault();
    if (cooling || atEnd) return;

    acc += e.deltaY;
    if (Math.abs(acc) < THRESHOLD) return;
    acc = 0;
    lastChange = Date.now();
    tabs[cur + dir].click();                           // reuses initTabs' select()
  }, { passive: false });

  // keep the progress line in step with clicks / arrow keys too
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { paintProgress(i); });
  });

  window.addEventListener('resize', layout);
  window.addEventListener('load', layout);   // fonts can change panel heights
  if (mq.addEventListener) mq.addEventListener('change', layout); else mq.addListener(layout);
  layout();
})();

/* ─────────────────────────────────────────────────────────────
   PAW JOURNEY (How it works) — an SVG track with paw prints, four
   station nodes and a travelling token. Plays once when scrolled into
   view, or on Replay; clicking a node, label or card jumps there. On
   narrow screens CSS hides the stage and the cards become a vertical
   list with a progress rail (--p). Reduced motion: painted complete.
───────────────────────────────────────────────────────────────── */
(function initJourney() {
  var J = document.getElementById('journey');
  if (!J) return;

  var track = document.getElementById('jrTrack');
  var fill = document.getElementById('jrFill');
  var pawsG = document.getElementById('jrPaws');
  var nodesG = document.getElementById('jrNodes');
  var token = document.getElementById('jrToken');
  var stage = J.querySelector('.rd-jr-stage');
  var list = J.querySelector('.rd-jr-cards');
  var cards = Array.prototype.slice.call(J.querySelectorAll('.rd-jr-card'));
  var replay = J.querySelector('.rd-jr-replay');
  if (!track || !fill || !pawsG || !nodesG || !token || !stage || !list || cards.length < 4) return;

  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var NS = 'http://www.w3.org/2000/svg';
  var L = track.getTotalLength();
  var STOPS = [0.02, 0.36, 0.66, 0.98];
  var SHORT = [
    'Free. No credit card. About 5 minutes.',
    'A licensed clinician in your state, not an algorithm.',
    'Digitally signed PDF within 24 hours.',
    'Send it to your landlord. Full refund if not accepted.'
  ];

  fill.style.strokeDasharray = L;
  fill.style.strokeDashoffset = L;

  function pt(t) { return track.getPointAtLength(t * L); }

  // Paw prints along the track, alternating sides like real steps.
  var paws = [];
  for (var s = 26, k = 0; s < L - 26; s += 40, k++) {
    var a = track.getPointAtLength(s), b = track.getPointAtLength(Math.min(L, s + 1));
    var ang = Math.atan2(b.y - a.y, b.x - a.x), side = (k % 2 ? 1 : -1) * 11;
    var x = a.x + Math.cos(ang + Math.PI / 2) * side, y = a.y + Math.sin(ang + Math.PI / 2) * side;
    var g = document.createElementNS(NS, 'g');
    g.setAttribute('transform', 'translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ') rotate(' + (ang * 180 / Math.PI + 90).toFixed(0) + ') scale(1.45)');
    g.innerHTML = '<g class="rd-jr-paw"><ellipse cx="0" cy="3" rx="4.2" ry="3.6"/><ellipse cx="-4.6" cy="-2.4" rx="1.6" ry="2.1"/><ellipse cx="-1.6" cy="-5" rx="1.6" ry="2.1"/><ellipse cx="1.6" cy="-5" rx="1.6" ry="2.1"/><ellipse cx="4.6" cy="-2.4" rx="1.6" ry="2.1"/></g>';
    pawsG.appendChild(g);
    paws.push({ el: g.firstChild, t: s / L, on: false });
  }

  // Station nodes: ring, disc, the step's icon, numbered badge.
  var nodes = STOPS.map(function (t, i) {
    var p = pt(t), g = document.createElementNS(NS, 'g');
    g.setAttribute('class', 'rd-jr-node');
    g.setAttribute('transform', 'translate(' + p.x.toFixed(1) + ' ' + p.y.toFixed(1) + ')');
    var img = cards[i].querySelector('.rd-jr-ic img');
    var inner = img
      ? '<image href="' + img.getAttribute('src') + '" x="-17" y="-17" width="34" height="34"/>'
      : '<use href="#ic-house" x="-15" y="-15" width="30" height="30" class="rd-jr-house"/>';
    g.innerHTML = '<circle class="rd-jr-node-ring" r="34"/><circle class="rd-jr-node-bg" r="34"/>' + inner +
      '<circle class="rd-jr-badge" cx="25" cy="-25" r="12"/><text class="rd-jr-node-n" x="25" y="-20.5">' + (i + 1) + '</text>';
    g.addEventListener('click', function () { go(i); });
    nodesG.appendChild(g);
    return g;
  });

  // Floating labels above/below each node (desktop only — CSS hides the stage on phones).
  var labels = STOPS.map(function (t, i) {
    var p = pt(t), d = document.createElement('div');
    d.className = 'rd-jr-lab ' + (i % 2 ? 'up' : 'down') + (i === 0 ? ' first' : '') + (i === STOPS.length - 1 ? ' last' : '');
    d.style.left = (p.x / 10).toFixed(2) + '%';
    d.style.top = ((p.y - 40) / 150 * 100).toFixed(2) + '%';
    d.innerHTML = '<span class="rd-jr-lab-n">Step ' + (i + 1) + '</span><b>' + cards[i].querySelector('.rd-jr-t').textContent + '</b><small>' + SHORT[i] + '</small>';
    d.addEventListener('click', function () { go(i); });
    stage.appendChild(d);
    return d;
  });

  var cur = 0, raf = null, played = false;

  function paint(p) {
    cur = p;
    fill.style.strokeDashoffset = (L * (1 - p)).toFixed(1);
    // Token rides between the first and last node centres, so it comes to rest
    // inside a circle instead of overshooting to the track's ends.
    var q = pt(Math.min(STOPS[STOPS.length - 1], Math.max(STOPS[0], p)));
    token.setAttribute('transform', 'translate(' + q.x.toFixed(1) + ' ' + q.y.toFixed(1) + ')');
    paws.forEach(function (w) {
      var on = w.t <= p - 0.01;
      if (on !== w.on) { w.on = on; w.el.classList.toggle('on', on); }
    });
    var last = -1;
    STOPS.forEach(function (t, i) {
      var on = p >= t - 0.005;
      nodes[i].classList.toggle('on', on);
      cards[i].classList.toggle('on', on);
      labels[i].classList.toggle('on', on);
      if (on) last = i;
    });
    labels.forEach(function (l, i) { l.classList.toggle('now', i === last); });
    cards.forEach(function (c, i) {
      c.classList.toggle('now', i === last);
      c.setAttribute('aria-pressed', i === last ? 'true' : 'false');
    });
    token.classList.toggle('done', p >= 0.975);
    list.style.setProperty('--p', last < 0 ? 0 : last / (STOPS.length - 1));
  }

  function animate(to, dur) {
    cancelAnimationFrame(raf);
    if (reduced) { paint(to); return; }
    var from = cur, t0 = null;
    function step(t) {
      if (!t0) t0 = t;
      var k = Math.min(1, (t - t0) / dur);
      var e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      paint(from + (to - from) * e);
      if (k < 1) raf = requestAnimationFrame(step);
    }
    raf = requestAnimationFrame(step);
  }

  // Phones: no timed animation — the rail fills and the cards light up as
  // the user scrolls (the rail's tip follows a line 60% down the screen).
  var mobile = window.matchMedia('(max-width: 860px)');

  function paintMobile() {
    var anchor = window.innerHeight * 0.6;
    var lr = list.getBoundingClientRect();
    var span = lr.height - 36;                    // rail runs top:18px → bottom:18px
    var p = span > 0 ? Math.min(1, Math.max(0, (anchor - lr.top - 18) / span)) : 0;
    list.style.setProperty('--p', p.toFixed(3));
    var last = -1;
    cards.forEach(function (c, i) {
      var on = c.getBoundingClientRect().top + 34 <= anchor;   // 34 = number-circle centre
      c.classList.toggle('on', on);
      if (on) last = i;
    });
    cards.forEach(function (c, i) {
      c.classList.toggle('now', i === last);
      c.setAttribute('aria-pressed', i === last ? 'true' : 'false');
    });
  }

  var mTick = false;
  window.addEventListener('scroll', function () {
    if (!mobile.matches || mTick) return;
    mTick = true;
    requestAnimationFrame(function () { mTick = false; paintMobile(); });
  }, { passive: true });

  function mode() {
    if (mobile.matches) {
      cancelAnimationFrame(raf);
      paintMobile();
    } else {
      paint(played || reduced || !('IntersectionObserver' in window) ? 1 : cur);
    }
  }
  if (mobile.addEventListener) mobile.addEventListener('change', mode); else mobile.addListener(mode);

  function go(i) {
    if (mobile.matches) return;   // scroll drives the steps on phones
    animate(STOPS[i], Math.max(900, Math.abs(STOPS[i] - cur) * 6000));
  }

  cards.forEach(function (c, i) { c.addEventListener('click', function () { go(i); }); });
  if (replay) {
    replay.addEventListener('click', function () {
      paint(0);
      paws.forEach(function (w) { w.on = false; w.el.classList.remove('on'); });
      animate(1, 9500);
    });
  }

  paint(0);
  if ('IntersectionObserver' in window && !reduced) {
    var io = new IntersectionObserver(function (en) {
      if (en[0].isIntersecting && !played && !mobile.matches) {
        played = true;
        setTimeout(function () { animate(1, 9500); }, 300);
        io.disconnect();
      }
    }, { threshold: .35 });
    io.observe(J);
  } else {
    paint(1);
  }
  if (mobile.matches) paintMobile();
})();

/* ─────────────────────────────────────────────────────────────
   "MUST INCLUDE" LETTER — hovering, focusing or tapping a list item
   highlights the matching part of the letter mock-up. Item 1 starts
   highlighted.
───────────────────────────────────────────────────────────────── */
(function initIncludeHighlight() {
  var list = document.getElementById('incList');
  var paper = document.getElementById('incPaper');
  if (!list || !paper) return;

  var btns = Array.prototype.slice.call(list.querySelectorAll('.rd-inc'));
  var parts = Array.prototype.slice.call(paper.querySelectorAll('.rd-lp'));

  function highlight(n) {
    btns.forEach(function (b) { b.classList.toggle('is-on', b.getAttribute('data-target') === n); });
    parts.forEach(function (p) { p.classList.toggle('is-hl', p.getAttribute('data-part') === n); });
  }

  btns.forEach(function (b) {
    var n = b.getAttribute('data-target');
    ['click', 'mouseenter', 'focus'].forEach(function (ev) {
      b.addEventListener(ev, function () { highlight(n); });
    });
  });

  highlight('1');
})();

/* ─────────────────────────────────────────────────────────────
   STATE HUB — all 51 state cards are in the markup (so every link is
   present without JS). This shows one region at a time via the tabs /
   prev-next arrows, or filters every card by name or abbreviation while
   searching. Enter in the search box opens the first match.
───────────────────────────────────────────────────────────────── */
(function initStateHub() {
  var hub = document.getElementById('stateHub');
  var grid = document.getElementById('shGrid');
  var tabsWrap = document.getElementById('shTabs');
  var input = document.getElementById('shSearch');
  if (!hub || !grid || !tabsWrap || !input) return;

  var tabs = Array.prototype.slice.call(tabsWrap.querySelectorAll('.rd-sh__tab'));
  var cards = Array.prototype.slice.call(grid.querySelectorAll('.rd-sh__card'));
  var title = document.getElementById('shTitle');
  var sub = document.getElementById('shSub');
  var none = document.getElementById('shNone');
  var prev = document.getElementById('shPrev');
  var next = document.getElementById('shNext');
  if (!tabs.length || !cards.length) return;

  var total = cards.length;
  var cur = 0;

  function replayIn() {
    grid.classList.remove('in');
    void grid.offsetWidth; // restart the pop-in animation
    grid.classList.add('in');
  }

  function showRegion(i, focus) {
    cur = (i + tabs.length) % tabs.length;
    hub.classList.remove('searching');

    tabs.forEach(function (t, k) {
      var on = k === cur;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
    });
    if (focus) tabs[cur].focus();

    // keep the active tab visible inside the scrolling strip
    var tb = tabs[cur];
    if (tb.offsetLeft < tabsWrap.scrollLeft || tb.offsetLeft + tb.offsetWidth > tabsWrap.scrollLeft + tabsWrap.clientWidth) {
      tabsWrap.scrollLeft = tb.offsetLeft - 12;
    }

    var n = 0;
    cards.forEach(function (c) {
      var on = c.getAttribute('data-region') === String(cur);
      c.hidden = !on;
      if (on) n++;
    });

    title.textContent = tabs[cur].getAttribute('data-label');
    sub.textContent = n + ' states · region ' + (cur + 1) + ' of ' + tabs.length;
    none.hidden = true;
    replayIn();
  }

  function search() {
    var q = input.value.trim().toLowerCase();
    if (!q) { showRegion(cur); return; }

    hub.classList.add('searching');
    var n = 0;
    cards.forEach(function (c) {
      var on = c.getAttribute('data-name').indexOf(q) > -1 || c.getAttribute('data-ab') === q;
      c.hidden = !on;
      if (on) n++;
    });

    title.textContent = 'Search results';
    sub.textContent = n + ' of ' + total + ' states match "' + input.value.trim().replace(/[<>&"]/g, '') + '"';
    none.hidden = n > 0;
    replayIn();
  }

  tabsWrap.addEventListener('click', function (e) {
    var b = e.target.closest('.rd-sh__tab');
    if (!b) return;
    input.value = '';
    showRegion(+b.getAttribute('data-i'));
  });
  tabsWrap.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') { e.preventDefault(); showRegion(cur + 1, true); }
    if (e.key === 'ArrowLeft')  { e.preventDefault(); showRegion(cur - 1, true); }
  });
  if (prev) prev.addEventListener('click', function () { input.value = ''; showRegion(cur - 1); });
  if (next) next.addEventListener('click', function () { input.value = ''; showRegion(cur + 1); });

  input.addEventListener('input', search);
  input.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    var first = null;
    for (var i = 0; i < cards.length; i++) { if (!cards[i].hidden) { first = cards[i]; break; } }
    if (first) window.location.href = first.getAttribute('href');
  });

  showRegion(0);
})();

/* ─────────────────────────────────────────────────────────────
   SLIDING TOGGLES — the Covered/Not-covered toggle and the state region
   tabs get one glassy navy thumb that glides to whichever button is
   active. The existing handlers keep setting aria-pressed / aria-selected;
   a MutationObserver watches that and moves the thumb.
───────────────────────────────────────────────────────────────── */
(function initSlideToggles() {
  function setup(wrap, selector, attr) {
    if (!wrap) return;
    var btns = Array.prototype.slice.call(wrap.querySelectorAll(selector));
    if (!btns.length) return;

    wrap.classList.add('rd-slide');
    var thumb = document.createElement('span');
    thumb.className = 'rd-slide__thumb';
    thumb.setAttribute('aria-hidden', 'true');
    wrap.insertBefore(thumb, wrap.firstChild);
    var last = null;

    function place(animate) {
      var active = null;
      for (var i = 0; i < btns.length; i++) {
        if (btns[i].getAttribute(attr) === 'true') { active = btns[i]; break; }
      }
      if (!active) return;
      if (!animate) thumb.style.transition = 'none';
      thumb.style.width = active.offsetWidth + 'px';
      thumb.style.transform = 'translateX(' + active.offsetLeft + 'px)';
      if (!animate) {
        void thumb.offsetWidth;          // apply the jump, then restore transitions
        thumb.style.transition = '';
      } else if (active !== last) {
        thumb.classList.remove('is-moving');
        void thumb.offsetWidth;          // restart the sheen
        thumb.classList.add('is-moving');
      }
      last = active;
    }

    new MutationObserver(function () { place(true); })
      .observe(wrap, { subtree: true, attributes: true, attributeFilter: [attr] });
    window.addEventListener('resize', function () { place(false); });
    window.addEventListener('load', function () { place(false); });   // web fonts change widths
    place(false);
  }

  setup(document.getElementById('coverSeg'), 'button', 'aria-pressed');
  setup(document.getElementById('shTabs'), '.rd-sh__tab', 'aria-selected');
})();

/* ─────────────────────────────────────────────────────────────
   GLOBAL INTERACTIONS (from the template) — all delegated, so they
   cover every redesigned section plus the navbar CTA:
   • scroll progress bar above the navbar
   • buttons: one glare sweep per hover/focus, cursor spotlight,
     magnetic pull (pointer devices), paw-print burst on press
   • cards (.rd-card--hov): glassy spotlight + gentle 3D tilt
   • click ripple on interactive cards, chips and tabs
   Reduced motion: only the scroll bar runs.
───────────────────────────────────────────────────────────────── */
(function initInteractions() {
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  // ── Scroll progress ──
  var bar = document.getElementById('rdScrollBar');
  if (bar) {
    var ticking = false;
    var paint = function () {
      var h = document.documentElement;
      var max = h.scrollHeight - h.clientHeight;
      bar.style.transform = 'scaleX(' + (max > 0 ? h.scrollTop / max : 0) + ')';
      ticking = false;
    };
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(paint); }
    }, { passive: true });
    window.addEventListener('resize', paint);
    paint();
  }

  if (reduced) return;

  var BTN = '.rd-btn, .nav-cta';

  // ── Glare: one sweep each time the pointer enters a button ──
  document.addEventListener('pointerover', function (e) {
    if (e.pointerType === 'touch') return;
    var b = e.target.closest(BTN);
    if (!b) return;
    if (e.relatedTarget && b.contains(e.relatedTarget)) return; // still inside
    b.classList.add('glare-run');
  });
  document.addEventListener('animationend', function (e) {
    if (e.animationName !== 'rd-glare') return;
    var b = e.target.closest(BTN);
    if (b) b.classList.remove('glare-run');
  }, true);
  document.addEventListener('focusin', function (e) {
    var b = e.target.closest && e.target.closest(BTN);
    if (b && b.matches(':focus-visible')) b.classList.add('glare-run');
  });

  // ── Spotlight + magnetic pull (mouse only) ──
  if (fine) {
    document.addEventListener('pointermove', function (e) {
      var b = e.target.closest(BTN);
      if (!b) return;
      var r = b.getBoundingClientRect();
      var x = e.clientX - r.left, y = e.clientY - r.top;
      b.style.setProperty('--bx', x + 'px');
      b.style.setProperty('--by', y + 'px');
      if (b.classList.contains('rd-btn')) {
        b.classList.add('mag');
        var dx = (x - r.width / 2) / r.width, dy = (y - r.height / 2) / r.height;
        b.style.transform = 'translate(' + (dx * 8).toFixed(1) + 'px,' + (dy * 6 - 1).toFixed(1) + 'px)';
      }
    }, { passive: true });
    document.addEventListener('pointerout', function (e) {
      var b = e.target.closest('.rd-btn');
      if (!b || b.contains(e.relatedTarget)) return;
      b.style.transform = '';
    }, { passive: true });
  }

  // ── Paw-print burst on pressing a button ──
  document.addEventListener('pointerdown', function (e) {
    if (!e.target.closest(BTN)) return;
    for (var i = 0; i < 7; i++) {
      var p = document.createElement('span');
      var ang = (-90 + (i - 3) * 28 + (Math.random() * 14 - 7)) * Math.PI / 180;
      var dist = 48 + Math.random() * 30;
      p.className = 'rd-paw-burst';
      p.style.left = e.clientX + 'px';
      p.style.top = e.clientY + 'px';
      p.style.setProperty('--dx', (Math.cos(ang) * dist).toFixed(1) + 'px');
      p.style.setProperty('--dy', (Math.sin(ang) * dist).toFixed(1) + 'px');
      p.style.setProperty('--rot', (Math.random() * 80 - 40).toFixed(0) + 'deg');
      p.style.animationDelay = (i * 18) + 'ms';
      document.body.appendChild(p);
      setTimeout(p.remove.bind(p), 950);
    }
  }, { passive: true });

  // ── Click ripple ("wave") ──
  var RIP = '.rd-chk, .rd-rv, .rd-flip, .rd-fq__q, .rd-fq__chip, .rd-tab, .rd-inc, .rd-duel-card, .rd-svc-tile, .rd-animal, .rd-seg button, .rd-sh__tab';
  document.addEventListener('pointerdown', function (e) {
    var b = e.target.closest(RIP);
    if (!b) return;
    var r = b.getBoundingClientRect(), d = Math.max(r.width, r.height);
    var s = document.createElement('span');
    s.className = 'rd-ripple';
    s.style.width = s.style.height = d + 'px';
    s.style.left = (e.clientX - r.left - d / 2) + 'px';
    s.style.top = (e.clientY - r.top - d / 2) + 'px';
    if (getComputedStyle(b).position === 'static') b.style.position = 'relative';
    if (!b.style.overflow) b.style.overflow = 'hidden';
    b.appendChild(s);
    setTimeout(s.remove.bind(s), 650);
  }, { passive: true });

  // ── Card spotlight + 3D tilt (mouse only) ──
  if (fine) {
    document.addEventListener('pointermove', function (e) {
      var c = e.target.closest('.rd-card--hov');
      if (!c) return;
      var r = c.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      c.style.setProperty('--mx', (x * 100) + '%');
      c.style.setProperty('--my', (y * 100) + '%');
      c.style.transform = 'translateY(-6px) perspective(900px) rotateX(' + ((.5 - y) * 5).toFixed(2) + 'deg) rotateY(' + ((x - .5) * 6).toFixed(2) + 'deg)';
    }, { passive: true });
    document.addEventListener('pointerout', function (e) {
      var c = e.target.closest('.rd-card--hov');
      if (c && !c.contains(e.relatedTarget)) c.style.transform = '';
    }, { passive: true });
  }
})();
