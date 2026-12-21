// Mazing design system guide: sidebar, scroll spy, copy helpers and the few interactive demos.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  // ---------- Toast ----------
  const toast = $('.g-toast');
  let toastTimer;
  const say = (msg) => {
    if (!toast) return;
    toast.querySelector('span').textContent = msg;
    toast.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-on'), 1600);
  };
  const copy = async (text, msg = 'Copied') => {
    try { await navigator.clipboard.writeText(text); say(msg); }
    catch {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); say(msg); } catch { say('Copy failed'); }
      ta.remove();
    }
  };

  // ---------- Copy hex values, tokens and code ----------
  document.addEventListener('click', (e) => {
    const hex = e.target.closest('[data-copy]');
    if (hex) { copy(hex.dataset.copy, `Copied ${hex.dataset.copy}`); return; }
    const demoBtn = e.target.closest('[data-copy-demo]');
    if (demoBtn) {
      const stage = demoBtn.closest('.g-demo').querySelector('.g-stage');
      const clone = stage.cloneNode(true);
      clone.querySelectorAll('[data-fit]').forEach((el) => { el.removeAttribute('style'); el.removeAttribute('data-fit'); });
      const html = clone.innerHTML.replace(/^\n+|\s+$/g, '');
      const indent = (html.match(/^[ \t]*(?=\S)/m) || [''])[0].length;
      const clean = html.split('\n').map((l) => l.slice(Math.min(indent, l.search(/\S|$/)))).join('\n');
      copy(clean, 'HTML copied');
      return;
    }
    const codeBtn = e.target.closest('[data-copy-code]');
    if (codeBtn) {
      const pre = codeBtn.closest('.g-code').querySelector('pre:not([hidden])');
      copy(pre.textContent, 'Code copied');
    }
  });

  // ---------- Mobile sidebar ----------
  const side = $('#g-side');
  const menuBtn = $('.g-menu-btn');
  const scrim = $('.g-scrim');
  const setMenu = (open) => {
    side.classList.toggle('is-open', open);
    scrim.classList.toggle('is-on', open);
    menuBtn.setAttribute('aria-expanded', String(open));
  };
  menuBtn?.addEventListener('click', () => setMenu(!side.classList.contains('is-open')));
  scrim?.addEventListener('click', () => setMenu(false));
  side?.addEventListener('click', (e) => { if (e.target.closest('a') && window.matchMedia('(max-width: 999px)').matches) setMenu(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && side.classList.contains('is-open')) { setMenu(false); menuBtn.focus(); } });

  // ---------- Sidebar filter ----------
  const filter = $('#g-filter');
  const empty = $('.g-nav-empty');
  filter?.addEventListener('input', () => {
    const q = filter.value.trim().toLowerCase();
    let shown = 0;
    $$('.g-nav-group').forEach((group) => {
      let any = 0;
      $$('li', group).forEach((li) => {
        const hit = !q || li.textContent.toLowerCase().includes(q) || (li.dataset.keys || '').includes(q);
        li.hidden = !hit; if (hit) any++;
      });
      group.hidden = !any; shown += any;
    });
    empty.style.display = shown ? 'none' : 'block';
  });

  // ---------- Scroll spy ----------
  const links = new Map($$('.g-nav-group a').map((a) => [a.getAttribute('href').slice(1), a]));
  const sections = $$('.g-sec[id]').filter((s) => links.has(s.id));
  let current = null;
  const setCurrent = (id) => {
    if (id === current) return;
    if (current && links.get(current)) links.get(current).removeAttribute('aria-current');
    current = id;
    const a = links.get(id);
    if (!a) return;
    a.setAttribute('aria-current', 'true');
    const box = side.getBoundingClientRect(), r = a.getBoundingClientRect();
    if (r.top < box.top + 60 || r.bottom > box.bottom - 40) a.scrollIntoView({ block: 'center' });
  };
  const spy = () => {
    const line = 120;
    let best = sections[0];
    for (const s of sections) { if (s.getBoundingClientRect().top - line <= 0) best = s; else break; }
    if (best) setCurrent(best.id);
  };
  let ticking = false;
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { spy(); ticking = false; }); } }, { passive: true });
  spy();

  // ---------- Testimonial carousel demo ----------
  $$('[data-carousel]').forEach((root) => {
    const slides = $$('[data-slide]', root);
    const counter = $('.mz-counter', root);
    let i = 0;
    const show = (n) => {
      i = (n + slides.length) % slides.length;
      slides.forEach((s, k) => { s.hidden = k !== i; });
      if (counter) counter.textContent = `${i + 1} / ${slides.length}`;
    };
    $('[data-prev]', root)?.addEventListener('click', () => show(i - 1));
    $('[data-next]', root)?.addEventListener('click', () => show(i + 1));
    show(0);
  });

  // ---------- Dots demo ----------
  $$('.mz-dots').forEach((dots) => {
    dots.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      $$('button', dots).forEach((x) => x.setAttribute('aria-current', String(x === b)));
    });
  });

  // ---------- Mega menu demo ----------
  $$('[data-mega-toggle]').forEach((btn) => {
    const panel = document.getElementById(btn.getAttribute('aria-controls'));
    btn.addEventListener('click', () => {
      const open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(open));
      if (panel) panel.hidden = !open;
    });
  });

  // ---------- Code tabs ----------
  $$('.g-code-tabs').forEach((tabs) => {
    const code = tabs.closest('.g-code');
    tabs.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      $$('button', tabs).forEach((x) => x.setAttribute('aria-selected', String(x === b)));
      $$('pre', code).forEach((p) => { p.hidden = p.id !== b.getAttribute('aria-controls'); });
    });
  });
  // ---------- Wide demos (the site header) scale down to fit their frame ----------
  const fitTargets = $$('.g-stage .mz-header');
  const fit = () => fitTargets.forEach((el) => {
    el.setAttribute('data-fit', '');
    el.style.zoom = '1';
    el.style.width = 'max-content';
    const natural = el.getBoundingClientRect().width;
    const box = getComputedStyle(el.parentElement);
    const room = el.parentElement.clientWidth - parseFloat(box.paddingLeft) - parseFloat(box.paddingRight);
    const z = Math.min(1, room / natural);
    el.style.zoom = String(z);
    if (z === 1) el.style.width = '';
  });
  if (fitTargets.length) {
    let raf = 0;
    const queue = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(fit); };
    fit();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    window.addEventListener('resize', queue);
  }

  // ---------- Deep links land on their section even after fonts and images shift the page ----------
  if (location.hash.length > 1) {
    let userMoved = false;
    ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach((t) => window.addEventListener(t, () => { userMoved = true; }, { once: true, passive: true }));
    const land = () => {
      if (userMoved) return;
      const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (target) target.scrollIntoView({ behavior: 'instant', block: 'start' });
    };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(land);
    window.addEventListener('load', land);
  }

  // ---------- Tokens: CSS straight from tokens.css, JSON built from it ----------
  const tokCss = document.getElementById('tok-css');
  const tokJson = document.getElementById('tok-json');
  if (tokCss && tokJson) {
    fetch('/mazing/assets/tokens.css')
      .then((r) => (r.ok ? r.text() : Promise.reject(r.status)))
      .then((css) => {
        tokCss.textContent = css.trim();
        const groupOf = (n) => {
          if (/^(font|weight|fs|lh|ls)(-|$)/.test(n)) return 'typography';
          if (/^space-/.test(n)) return 'spacing';
          if (/^(container|gutter|section-y|header-h)/.test(n)) return 'layout';
          if (/^radius-/.test(n)) return 'radius';
          if (/^(shadow|ring|focus)/.test(n)) return 'elevation';
          if (/^(dur|ease)/.test(n)) return 'motion';
          if (/^(gradient|lambda)/.test(n)) return 'gradient';
          return 'color';
        };
        const flat = {};
        const re = /--mz-([a-z0-9-]+)\s*:\s*([^;]+);/gi;
        let m;
        while ((m = re.exec(css))) flat[m[1]] = m[2].replace(/\s+/g, ' ').trim();
        const resolve = (v, depth = 0) => (depth > 5 ? v
          : v.replace(/var\(--mz-([a-z0-9-]+)\)/g, (all, k) => (k in flat ? resolve(flat[k], depth + 1) : all)));
        const out = {};
        Object.keys(flat).forEach((name) => {
          const group = groupOf(name);
          (out[group] = out[group] || {})[name] = resolve(flat[name]);
        });
        tokJson.textContent = JSON.stringify({ mazing: out }, null, 2);
      })
      .catch(() => {
        const msg = 'Tokens could not be loaded. Open /mazing/assets/tokens.css directly.';
        tokCss.textContent = msg;
        tokJson.textContent = msg;
      });
  }
})();
