// Mazing motion · v1.1
// The small helper behind the motion patterns in components.css: scroll reveals, image drift,
// the header's scroll behaviour and the mobile menu. No dependencies. Pages work without it.
// Prepared by Robert Riopel as a concept for Mazing GmbH.
(() => {
  document.documentElement.classList.add('mz-js');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  // A demo can scroll inside its own box: mark that box with data-mz-scroll-root.
  const rootOf = (el) => el.closest('[data-mz-scroll-root]');

  // ---------- Reveal on scroll ----------
  const observers = new Map();
  const observerFor = (root) => {
    if (!observers.has(root)) {
      observers.set(root, new IntersectionObserver((entries, io) => {
        entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
      }, { root, threshold: 0.15, rootMargin: '0px 0px -8% 0px' }));
    }
    return observers.get(root);
  };
  const number = (group) => {
    group.querySelectorAll('[data-mz-reveal-item]').forEach((el, i) => el.style.setProperty('--mz-i', String(Math.min(i, 5))));
  };
  const groupsIn = (scope) => {
    const list = [...scope.querySelectorAll('[data-mz-reveal]')];
    if (scope.matches && scope.matches('[data-mz-reveal]')) list.unshift(scope);
    return list;
  };
  const watch = (scope = document) => groupsIn(scope).forEach((g) => { number(g); observerFor(rootOf(g)).observe(g); });
  // Hide everything again without animating, then let it rise back in.
  const replay = (scope) => {
    const groups = groupsIn(scope);
    groups.forEach((g) => { g.classList.add('mz-reset'); g.classList.remove('is-in'); });
    void scope.offsetWidth;
    groups.forEach((g) => {
      g.classList.remove('mz-reset');
      const io = observerFor(rootOf(g));
      io.unobserve(g);
      io.observe(g);
    });
  };

  // ---------- Image drift: data-mz-parallax moves up to --mz-parallax while it crosses the view ----------
  const drifters = new Map();
  const drift = (root) => {
    const view = root ? root.getBoundingClientRect() : { top: 0, height: window.innerHeight };
    drifters.get(root).forEach((el) => {
      const r = el.parentElement.getBoundingClientRect();
      const p = ((r.top + r.height / 2) - (view.top + view.height / 2)) / (view.height / 2 + r.height / 2);
      el.style.setProperty('--mz-p', String(Math.max(-1, Math.min(1, p)).toFixed(3)));
    });
  };
  document.querySelectorAll('[data-mz-parallax]').forEach((el) => {
    const root = rootOf(el);
    if (!drifters.has(root)) {
      drifters.set(root, []);
      let ticking = false;
      (root || window).addEventListener('scroll', () => {
        if (ticking || reduce.matches) return;
        ticking = true;
        requestAnimationFrame(() => { drift(root); ticking = false; });
      }, { passive: true });
    }
    drifters.get(root).push(el);
  });
  drifters.forEach((_, root) => { if (!reduce.matches) drift(root); });

  // ---------- Header: solid once you scroll, hidden while you scroll down, back when you scroll up ----------
  document.querySelectorAll('[data-mz-header]').forEach((header) => {
    const root = rootOf(header);
    const y = () => (root ? root.scrollTop : window.scrollY);
    let last = y();
    let ticking = false;
    const update = () => {
      ticking = false;
      const now = y();
      header.classList.toggle('is-scrolled', now > 8);
      if (!header.classList.contains('is-menu-open')) {
        if (now > 90 && now > last + 4) header.classList.add('is-hidden');
        else if (now < last - 4 || now <= 90) header.classList.remove('is-hidden');
      }
      last = now;
    };
    (root || window).addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    header.addEventListener('focusin', () => header.classList.remove('is-hidden'));
    update();
  });

  // ---------- Mobile menu ----------
  document.querySelectorAll('[data-mz-menu]').forEach((btn) => {
    const sheet = document.getElementById(btn.getAttribute('aria-controls'));
    const header = btn.closest('[data-mz-header]');
    const scroller = rootOf(btn) || document.documentElement;
    const set = (open) => {
      btn.setAttribute('aria-expanded', String(open));
      btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      if (sheet) sheet.classList.toggle('is-open', open);
      if (header) { header.classList.toggle('is-menu-open', open); if (open) header.classList.remove('is-hidden'); }
      scroller.classList.toggle('mz-locked', open);
    };
    btn.addEventListener('click', () => set(btn.getAttribute('aria-expanded') !== 'true'));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') { set(false); btn.focus(); }
    });
    if (sheet) sheet.addEventListener('click', (e) => { if (e.target.closest('a')) set(false); });
  });

  watch();
  window.MazingMotion = { watch, replay };
})();
