/* Ad Engine nav injector — adds an "Ad Engine" link to the Velo app header nav.
   The app is a React SPA, so the nav renders after this script runs: we watch
   for it with a MutationObserver and inject once, then stop. The link clones the
   app's own .nav-link so it matches the header exactly. The module base is
   derived from the bundle script src, so the link works on the custom domain
   and on github.io alike. */
(function () {
  'use strict';

  function moduleBase() {
    var scripts = document.getElementsByTagName('script');
    for (var i = 0; i < scripts.length; i++) {
      var src = scripts[i].getAttribute('src') || '';
      if (/\/assets\/index-[A-Za-z0-9_-]+\.js$/.test(src)) {
        return src.slice(0, src.indexOf('/assets/')) || '/';
      }
    }
    return '';
  }

  function inject() {
    if (document.querySelector('a[data-velo-ad-engine]')) return true;
    var nav = document.querySelector('nav.nav');
    if (!nav) return false;
    var sample = nav.querySelector('a.nav-link');
    if (!sample) return false;
    var link = sample.cloneNode(false);
    link.setAttribute('data-velo-ad-engine', 'true');
    link.setAttribute('href', moduleBase() + '/ad-engine/');
    link.textContent = 'Ad Engine';
    link.classList.remove('active');
    link.removeAttribute('aria-current');
    nav.appendChild(link);
    return true;
  }

  function tryInject() {
    if (inject()) return;
    var obs = new MutationObserver(function () {
      if (inject()) obs.disconnect();
    });
    obs.observe(document.documentElement, { childList: true, subtree: true });
    setTimeout(function () { obs.disconnect(); }, 15000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', tryInject);
  } else {
    tryInject();
  }
})();
