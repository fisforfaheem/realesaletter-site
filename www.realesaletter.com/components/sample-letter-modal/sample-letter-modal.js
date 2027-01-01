/* Sample Letter Modal — reusable
   Triggers: any element with [data-esa-open="<modal-id>"]
   Close: any element with [data-esa-close] inside the modal, ESC, or backdrop click.
   PDF is lazy-loaded on first open (data-pdf attribute on .esa-modal__pdf). */
(function () {
  'use strict';

  function init () {
    var openers = document.querySelectorAll('[data-esa-open]');
    if (!openers.length) return;

    var lastFocus = null;
    var activeModal = null;

    function focusables (root) {
      return root.querySelectorAll(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"]), iframe'
      );
    }

    function ensurePdfLoaded (modal) {
      var slot = modal.querySelector('.esa-modal__pdf');
      if (!slot || slot.dataset.loaded === '1') return;
      var src = slot.getAttribute('data-pdf');
      if (!src) return;

      var fallback = slot.querySelector('.esa-modal__fallback a');
      if (fallback) fallback.setAttribute('href', src);

      var iframe = document.createElement('iframe');
      // Enable the browser's native PDF toolbar (zoom, page nav, fit-to-width).
      // view=FitH keeps the initial render width-fit, but the user can zoom from there.
      iframe.src = src + '#toolbar=1&navpanes=0&view=FitH';
      iframe.title = 'Sample ESA Letter PDF preview';
      iframe.loading = 'lazy';
      iframe.addEventListener('load', function () { slot.classList.add('is-loaded'); });
      slot.appendChild(iframe);
      slot.dataset.loaded = '1';
    }

    function openModal (id, trigger) {
      var modal = document.getElementById(id);
      if (!modal) return;
      lastFocus = trigger || document.activeElement;
      activeModal = modal;
      modal.hidden = false;
      requestAnimationFrame(function () { modal.classList.add('is-open'); });
      document.documentElement.style.overflow = 'hidden';
      document.body.style.overflow = 'hidden';
      ensurePdfLoaded(modal);
      var closeBtn = modal.querySelector('.esa-modal__close');
      if (closeBtn) closeBtn.focus();
    }

    function closeModal () {
      if (!activeModal) return;
      var modal = activeModal;
      modal.classList.remove('is-open');
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
      var onEnd = function () {
        modal.hidden = true;
        modal.removeEventListener('transitionend', onEnd);
      };
      modal.addEventListener('transitionend', onEnd);
      setTimeout(function () {
        if (!modal.classList.contains('is-open')) modal.hidden = true;
      }, 320);
      if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
      activeModal = null;
    }

    openers.forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        openModal(btn.getAttribute('data-esa-open'), btn);
      });
    });

    document.addEventListener('click', function (e) {
      var t = e.target.closest('[data-esa-close]');
      if (t && activeModal && activeModal.contains(t)) closeModal();
    });

    document.addEventListener('keydown', function (e) {
      if (!activeModal) return;
      if (e.key === 'Escape') { e.preventDefault(); closeModal(); return; }
      if (e.key === 'Tab') {
        var items = focusables(activeModal);
        if (!items.length) return;
        var first = items[0];
        var last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
