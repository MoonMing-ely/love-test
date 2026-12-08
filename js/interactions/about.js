(function () {
  "use strict";
  const api = window.AboutView;
  const params = new URLSearchParams(location.search);
  const saved = history.state?.loveTestAboutOverlayV1;
  const base = api.sourceRoute(saved?.base, location.href) || api.fallback(location.search);
  const active = api.viewName(params.get("view"));
  const view = api.create();
  view.setView(active, base);
  document.querySelector("body > .about-page").replaceWith(view.root);
  view.resume();
})();
