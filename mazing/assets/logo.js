// Mazing logo redesign concept: swap the chosen mark into every "at work" scene.
// Prepared by Robert Riopel as a concept for Mazing GmbH.
(() => {
  const group = document.querySelector('.lg-pick');
  const scenes = document.querySelector('[data-lg-scenes]');
  if (!group || !scenes) return;
  const buttons = [...group.querySelectorAll('[data-lg-pick]')];
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  let timer = 0;

  const paint = (name) => {
    scenes.querySelectorAll('[data-lg]').forEach((svg) => {
      const id = `lg-${name}${svg.dataset.lg === 'lock' ? '-lock' : ''}`;
      svg.setAttribute('viewBox', document.getElementById(id).getAttribute('viewBox'));
      svg.firstElementChild.setAttribute('href', `#${id}`);
    });
    scenes.classList.remove('is-swapping');
  };
  const pick = (button) => {
    buttons.forEach((b) => { b.setAttribute('aria-checked', String(b === button)); b.tabIndex = b === button ? 0 : -1; });
    clearTimeout(timer);
    if (reduce.matches) { paint(button.dataset.lgPick); return; }
    scenes.classList.add('is-swapping');
    timer = setTimeout(() => paint(button.dataset.lgPick), 160);
  };

  buttons.forEach((b, i) => {
    b.addEventListener('click', () => pick(b));
    b.addEventListener('keydown', (e) => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const next = buttons[(i + step + buttons.length) % buttons.length];
      next.focus();
      pick(next);
    });
  });
})();
