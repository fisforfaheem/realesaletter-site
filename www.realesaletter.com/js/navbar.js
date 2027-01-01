const nav     = document.getElementById('rel-nav');
const overlay = document.getElementById('nav-overlay');
const items   = nav.querySelectorAll('.nav-item');
let closeTimer;

// True on real pointer devices (desktop); false on touch-only (phones/tablets)
const isHoverDevice = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

function openItem(item) {
  clearTimeout(closeTimer);
  if (item.classList.contains('open')) return;
  items.forEach(i => {
    i.classList.remove('open');
    const b = i.querySelector('.nav-trigger');
    if (b) b.setAttribute('aria-expanded', 'false');
  });
  item.classList.add('open');
  const trigger = item.querySelector('.nav-trigger');
  if (trigger) trigger.setAttribute('aria-expanded', 'true');
  overlay.classList.add('on');
}

function closeAll() {
  clearTimeout(closeTimer);
  items.forEach(i => {
    i.classList.remove('open');
    const b = i.querySelector('.nav-trigger');
    if (b) b.setAttribute('aria-expanded', 'false');
  });
  overlay.classList.remove('on');
}

function scheduleClose() {
  clearTimeout(closeTimer);
  // Small grace period so the cursor can travel from trigger into the dropdown
  closeTimer = setTimeout(closeAll, 150);
}

items.forEach(item => {
  const trigger = item.querySelector('.nav-trigger');
  if (!trigger) return;

  if (isHoverDevice) {
    // Desktop: open on hover, close when mouse leaves the entire nav-item
    // (nav-item wraps both the trigger and the .dd panel, so leaving either closes it)
    item.addEventListener('mouseenter', () => openItem(item));
    item.addEventListener('mouseleave', scheduleClose);
  }

  // Click always works — for accessibility and as a fallback on touch/hybrid devices
  trigger.addEventListener('click', e => {
    e.stopPropagation();
    if (item.classList.contains('open')) closeAll();
    else openItem(item);
  });
});

// On desktop, moving the mouse onto the overlay (outside all nav-items) starts the close timer
if (isHoverDevice) {
  overlay.addEventListener('mouseenter', scheduleClose);
}

overlay.addEventListener('click', closeAll);
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeAll(); });
window.addEventListener('scroll', () => { if (window.scrollY > 20) closeAll(); }, { passive: true });

// ── Mobile menu ─────────────────────────────────────────────────────────────
const mobToggle = document.getElementById('mob-toggle');
mobToggle.addEventListener('click', () => {
  const isOpen = document.body.classList.toggle('nav-open');
  mobToggle.setAttribute('aria-expanded', isOpen);
  closeAll();
});

document.querySelectorAll('.mob-trigger').forEach(trigger => {
  trigger.addEventListener('click', () => {
    const section = trigger.closest('.mob-section');
    const isOpen  = section.classList.contains('open');
    document.querySelectorAll('.mob-section').forEach(s => s.classList.remove('open'));
    if (!isOpen) section.classList.add('open');
  });
});

document.querySelectorAll('#mobile-menu a').forEach(a => {
  a.addEventListener('click', () => {
    document.body.classList.remove('nav-open');
    mobToggle.setAttribute('aria-expanded', 'false');
  });
});

// Login button — open auth modal
// NOTE: there are two .loginBtn elements (desktop nav + mobile menu),
// so bind every match, not just the first (querySelector only returns one).
document.querySelectorAll('.loginBtn').forEach(loginBtn => {
  loginBtn.addEventListener('click', () => {
    // Close the mobile menu first so the modal isn't hidden behind it
    document.body.classList.remove('nav-open');
    mobToggle.setAttribute('aria-expanded', 'false');
    document.querySelector('.authForm')?.classList.add('show');
    document.body.style.overflow = 'hidden';
  });
});

// Dashboard avatar — toggle dropdown on click (mobile-friendly)
const dashboardMenu = document.querySelector('.dashboard-menu');
if (dashboardMenu) {
  dashboardMenu.querySelector('.dashboardBtn')?.addEventListener('click', e => {
    e.stopPropagation();
    dashboardMenu.classList.toggle('open');
  });
  document.addEventListener('click', () => dashboardMenu.classList.remove('open'));
}
