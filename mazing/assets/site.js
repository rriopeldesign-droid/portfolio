// Mazing website concept: page behaviour. The 3D room lives in room.js and loads on its own.
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  // ---------- The 3D room. The page works without it ----------
  const stage = $('[data-stage]');
  let room = null;
  if (stage) {
    import(stage.dataset.src).then((m) => { room = m.mount(stage); window.mazingRoom = room; }).catch((e) => { stage.classList.add('no-3d'); console.error(e); });
  }

  // ---------- Links that open the room in one of its three modes ----------
  document.addEventListener('click', (e) => {
    const open = e.target.closest('[data-open]');
    if (open && room) { e.preventDefault(); room.open(open.dataset.open); return; }
    if (e.target.closest('a[href="#soon"]')) { e.preventDefault(); soon(); }
  });

  // ---------- Pages that don't exist yet say so ----------
  const note = $('[data-soon]');
  let timer;
  const soon = () => {
    note.textContent = 'This page comes in the next part of the redesign.';
    note.classList.add('is-on');
    clearTimeout(timer);
    timer = setTimeout(() => note.classList.remove('is-on'), 2600);
  };

  // ---------- Header menus: hover, click and keyboard ----------
  const items = $$('.w-nav > li').filter((li) => $('.w-drop', li));
  const setMenu = (li, open) => { li.classList.toggle('is-open', open); $('button', li).setAttribute('aria-expanded', String(open)); };
  const closeAll = (but) => items.forEach((li) => { if (li !== but) setMenu(li, false); });
  items.forEach((li) => {
    let t;
    li.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { clearTimeout(t); closeAll(li); setMenu(li, true); } });
    li.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') t = setTimeout(() => setMenu(li, false), 140); });
    $('button', li).addEventListener('click', (e) => { if (e.detail && window.matchMedia('(hover: hover)').matches) return; closeAll(li); setMenu(li, !li.classList.contains('is-open')); });
    li.addEventListener('focusout', (e) => { if (!li.contains(e.relatedTarget)) setMenu(li, false); });
    li.addEventListener('keydown', (e) => { if (e.key === 'Escape') { setMenu(li, false); $('button', li).focus(); } });
    $$('a', li).forEach((a) => a.addEventListener('click', () => setMenu(li, false)));
  });

  // ---------- Customer proof: each logo is a tab ----------
  $$('[data-proof]').forEach((root) => {
    const tabs = $$('[role="tab"]', root), panels = tabs.map((t) => document.getElementById(t.getAttribute('aria-controls'))), counter = $('.mz-counter', root);
    let i = 0;
    const show = (n, focus) => {
      i = (n + tabs.length) % tabs.length;
      tabs.forEach((t, k) => { t.setAttribute('aria-selected', String(k === i)); t.tabIndex = k === i ? 0 : -1; panels[k].hidden = k !== i; });
      counter.textContent = `${i + 1} / ${tabs.length}`;
      if (focus) tabs[i].focus();
    };
    tabs.forEach((t, k) => t.addEventListener('click', () => show(k)));
    $('[role="tablist"]', root).addEventListener('keydown', (e) => {
      const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (to !== undefined) { e.preventDefault(); show(to, true); }
    });
    $('[data-prev]', root).addEventListener('click', () => show(i - 1));
    $('[data-next]', root).addEventListener('click', () => show(i + 1));
  });

  // ---------- Links to a place on this page ----------
  $$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    const id = a.getAttribute('href').slice(1), to = id && id !== 'soon' && !a.dataset.open && document.getElementById(id);
    if (!to) return;
    e.preventDefault();
    const top = id === 'top' ? 0 : to.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top, behavior: reduce.matches ? 'auto' : 'smooth' });
    if (id === 'main') { to.tabIndex = -1; to.focus({ preventScroll: true }); }
  }));
})();
