// ── Cookie consent and Microsoft Clarity ─────────────────────────────────────
// One file for every page. Clarity loads only on the live domain, and only after the visitor
// clicks Accept. Before that, or after Decline, nothing here contacts clarity.ms.
// Any link with data-cookie-settings reopens the question (without JavaScript it leads to the
// privacy page instead). The words follow the page's lang attribute.
(function () {
  var PROJECT = '1018gqdqy4a';
  var LIVE_HOST = 'robertriopel.ca';
  var KEY = 'cookie-consent';
  var ASK_AGAIN = 182 * 24 * 60 * 60 * 1000; // an answer holds for six months

  var TEXT = {
    en: {
      label: 'Cookies', body: 'This site uses analytics cookies from Microsoft to improve your experience.',
      link: 'Privacy', href: '/privacy/', accept: 'Accept', decline: 'Decline', close: 'Close',
      granted: 'Currently accepted.', denied: 'Currently declined.'
    },
    fr: {
      label: 'Cookies', body: 'Ce site utilise des cookies d’analyse de Microsoft pour améliorer votre expérience.',
      link: 'Confidentialité', href: '/fr/confidentialite/', accept: 'Accepter', decline: 'Refuser', close: 'Fermer',
      granted: 'Actuellement acceptés.', denied: 'Actuellement refusés.'
    },
    de: {
      label: 'Cookies', body: 'Diese Website verwendet Analyse-Cookies von Microsoft, um Ihr Nutzungserlebnis zu verbessern.',
      link: 'Datenschutz', href: '/de/datenschutz/', accept: 'Akzeptieren', decline: 'Ablehnen', close: 'Schließen',
      granted: 'Derzeit akzeptiert.', denied: 'Derzeit abgelehnt.'
    }
  };
  var T = TEXT[document.documentElement.lang] || TEXT.en;

  // ── The answer, kept in this browser ──
  function answer() {
    try {
      var saved = JSON.parse(localStorage.getItem(KEY));
      if (saved && Date.now() - saved.at < ASK_AGAIN) return saved.value;
    } catch (e) {}
    return null;
  }
  function remember(value) {
    try { localStorage.setItem(KEY, JSON.stringify({ value: value, at: Date.now() })); }
    catch (e) { try { localStorage.removeItem(KEY); } catch (err) {} } // never leave an old yes behind
  }

  // ── Clarity ──
  var loaded = false;
  function load() {
    if (loaded || location.hostname !== LIVE_HOST) return;
    loaded = true;
    // Microsoft's own loader, unchanged
    (function(c,l,a,r,i,t,y){
        c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
        t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
        y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
    })(window, document, "clarity", "script", PROJECT);
    // Consent API v2: https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-consent-api-v2
    window.clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' });
  }
  function clearCookies() {
    var host = location.hostname;
    ['_clck', '_clsk'].forEach(function (name) {
      ['', ';domain=' + host, ';domain=.' + host].forEach(function (domain) {
        document.cookie = name + '=;path=/;max-age=0' + domain;
      });
    });
    try { sessionStorage.removeItem('_cltk'); } catch (e) {} // Clarity's id for this tab
  }
  // Told "denied", Clarity deletes its cookies and stops, then starts again a moment later without
  // cookies. Withdrawing means stopping, so cancel every timer it set during that call (timer ids
  // count up), then reload so its script is no longer on the page at all.
  function withdraw() {
    var id = setTimeout(function () {}, 0);
    window.clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' });
    for (var last = setTimeout(function () {}, 0); id <= last; id++) clearTimeout(id);
    clearCookies();
    location.reload();
  }

  // ── The question ──
  var CSS =
    '.consent{position:fixed;right:1.25rem;bottom:1.25rem;z-index:110;box-sizing:border-box;width:min(21rem,calc(100vw - 2rem));padding:1.15rem 1.2rem 1.2rem;' +
      'border:1px solid rgba(245,240,235,.16);border-radius:16px;background:#012B1D;color:#F5F0EB;box-shadow:0 24px 60px -20px rgba(0,0,0,.55);' +
      'font:400 .875rem/1.55 "Inter Tight","DM Sans",system-ui,sans-serif;letter-spacing:normal;text-align:left;cursor:auto;animation:consent-in .6s cubic-bezier(.16,1,.3,1) both}' +
    '.forest-page .consent{bottom:4.4rem}' + // above the forest's own buttons
    '.consent:focus{outline:none}' +
    '.consent p{margin:0}' +
    '.consent.is-answered p{padding-right:2rem}' + // room for the close button
    '.consent .consent-now{margin-top:.4rem;color:rgba(245,240,235,.75)}' +
    '.consent a{color:#F5F0EB;text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:4px}' +
    '.consent a:hover{color:#FEB192}' +
    '.consent-actions{display:grid;grid-template-columns:1fr 1fr;gap:.625rem;margin-top:.95rem}' +
    '.consent-actions button{box-sizing:border-box;min-height:2.75rem;margin:0;padding:.5rem .75rem;border:1px solid #F5F0EB;border-radius:999px;background:#F5F0EB;color:#012B1D;' +
      'font:600 .8125rem/1.2 "Inter Tight","DM Sans",system-ui,sans-serif;letter-spacing:.04em;cursor:pointer;transition:background-color .3s ease,border-color .3s ease}' +
    '.consent-actions button:hover{background:#fff;border-color:#fff}' + // quiet: reopened from the footer, a button is already under the cursor
    '.consent-close{position:absolute;top:.6rem;right:.6rem;display:grid;place-items:center;width:2.75rem;height:2.75rem;margin:0;padding:0;border:0;border-radius:50%;background:none;color:rgba(245,240,235,.7);cursor:pointer}' +
    '.consent-close:hover{color:#F5F0EB}' +
    '.consent a:focus-visible,.consent button:focus-visible{outline:2px solid #FEB192;outline-offset:3px;border-radius:999px}' +
    '.consent a:focus-visible{border-radius:4px}' +
    '@keyframes consent-in{from{opacity:0;transform:translateY(12px)}}' +
    '@media (max-width:720px){.consent{left:1rem;right:1rem;bottom:calc(1rem + env(safe-area-inset-bottom));width:auto;padding:1rem 1.1rem 1.1rem}.forest-page .consent{bottom:4rem}}' +
    '@media (prefers-reduced-motion:reduce){.consent{animation:none}}' +
    '@media print{.consent{display:none}}';

  var box = null, opener = null;
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    if (tag === 'button') node.type = 'button';
    return node;
  }
  function close() {
    if (!box) return;
    box.remove();
    box = null;
    if (opener) opener.focus();
    opener = null;
  }
  function decide(value) {
    remember(value);
    close();
    if (value === 'granted') load();
    else if (loaded) withdraw();
    else clearCookies();
  }
  // from: the link that asked for it. On a first visit there is none, and the page keeps its focus.
  function ask(from) {
    close();
    if (!document.getElementById('consent-css')) {
      var style = el('style', '', CSS);
      style.id = 'consent-css';
      document.head.appendChild(style);
    }
    opener = from || null;
    var now = answer();
    box = el('div', now ? 'consent is-answered' : 'consent');
    box.setAttribute('role', 'region');
    box.setAttribute('aria-label', T.label);
    box.tabIndex = -1;
    var body = el('p', 'consent-body', T.body + ' '), link = el('a', '', T.link);
    link.href = T.href;
    body.appendChild(link);
    box.appendChild(body);
    if (now) box.appendChild(el('p', 'consent-now', T[now]));
    var actions = el('div', 'consent-actions');
    var accept = el('button', '', T.accept), decline = el('button', '', T.decline);
    accept.addEventListener('click', function () { decide('granted'); });
    decline.addEventListener('click', function () { decide('denied'); });
    actions.appendChild(accept);
    actions.appendChild(decline);
    box.appendChild(actions);
    if (now) { // already answered, so leaving things as they are is an option
      var x = el('button', 'consent-close');
      x.setAttribute('aria-label', T.close);
      x.innerHTML = '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M2 2l10 10M12 2L2 12"/></svg>';
      x.addEventListener('click', close);
      box.appendChild(x);
    }
    // The maze and the forest listen for keys and clicks on the whole page. These are not for them.
    box.addEventListener('click', function (e) { e.stopPropagation(); });
    box.addEventListener('keydown', function (e) {
      e.stopPropagation();
      if (e.key === 'Escape' && answer()) close();
    });
    document.body.insertBefore(box, document.body.firstChild); // first in the tab order
    if (opener) box.focus();
  }

  // ── Start ──
  document.querySelectorAll('[data-cookie-settings]').forEach(function (link) {
    link.addEventListener('click', function (e) { e.preventDefault(); ask(link); });
    link.addEventListener('keydown', function (e) { e.stopPropagation(); }); // Enter would start the maze
  });
  // Follow an answer given in another tab, or since this page went into the back button's cache
  function follow() {
    var now = answer();
    if (now === 'granted') { close(); load(); }
    else if (loaded) withdraw();
    else if (now === 'denied') { close(); clearCookies(); }
  }
  addEventListener('storage', function (e) { if (e.key === KEY || e.key === null) follow(); });
  addEventListener('pageshow', function (e) { if (e.persisted) follow(); });

  if (answer() === 'granted') load();
  else {
    clearCookies();
    if (!answer()) ask();
  }
})();
