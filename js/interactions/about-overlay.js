(function () {
  "use strict";
  const source = document.querySelector("body > .home:not(.about-page)");
  if (!source || !window.HTMLDialogElement?.prototype.showModal) return;
  const api = window.AboutView;
  const key = "loveTestAboutOverlayV1";
  const owner = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let dialog, view, animation, saved, anchor;
  let intent = 0;
  let quizWait = null;
  let phase = "closed";
  let returning = false;
  const setPhase = value => { phase = value; if (dialog) dialog.dataset.phase = value; };
  const data = () => {
    const value = history.state?.[key];
    return value?.owner === owner && location.pathname === "/html/about.html" ? value : null;
  };

  function back(all = false) {
    const current = data();
    if (!current || returning) return;
    returning = true;
    history.go(all ? -current.trail.length : -1);
  }

  function ensure() {
    if (dialog) return;
    dialog = document.createElement("dialog");
    dialog.className = "about-overlay";
    dialog.setAttribute("aria-label", "关于页面");
    view = api.create();
    dialog.append(view.root);
    document.body.append(dialog);
    dialog.addEventListener("cancel", event => {
      event.preventDefault();
      back(true);
    });
  }

  function lock(trigger) {
    const result = source.querySelector(".result-content");
    saved = { x: scrollX, y: scrollY, overflow: document.documentElement.style.overflow,
      padding: document.body.style.paddingRight, title: document.title, result, resultY: result?.scrollTop, trigger };
    document.title = "关于情感被骗指数测试";
    const width = innerWidth - document.documentElement.clientWidth;
    if (width) document.body.style.paddingRight = `${parseFloat(getComputedStyle(document.body).paddingRight) + width}px`;
    document.documentElement.style.overflow = "hidden";
  }

  function unlock() {
    if (!saved) return;
    document.documentElement.style.overflow = saved.overflow;
    document.body.style.paddingRight = saved.padding;
    document.title = saved.title;
    if (saved.result) saved.result.scrollTop = saved.resultY;
    window.scrollTo({ left: saved.x, top: saved.y, behavior: "instant" });
    if (saved.trigger?.isConnected) saved.trigger.focus({ preventScroll: true });
    saved = null;
  }

  function close() {
    dialog.close();
    view.pause();
    unlock();
    setPhase("closed");
  }

  function revealFrames() {
    const rect = anchor?.isConnected ? anchor.getBoundingClientRect() : view.controls[0].getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const radius = Math.hypot(Math.max(x, dialog.clientWidth - x), Math.max(y, dialog.clientHeight - y)) + 2;
    const circle = size => ({ clipPath: `circle(${size}px at ${x}px ${y}px)` });
    return [circle(Math.max(rect.width, rect.height) / 2), circle(radius)];
  }

  async function transition(opening) {
    const fade = reduced.matches;
    const [small, full] = fade ? [{ opacity: 0 }, { opacity: 1 }] : revealFrames();
    const property = fade ? "opacity" : "clipPath";
    const start = animation ? { [property]: getComputedStyle(view.root)[property] } : (opening ? small : full);
    animation?.cancel();
    setPhase(opening ? "opening" : "closing");
    const motion = view.root.animate([start, opening ? full : small], {
      duration: fade ? (opening ? 110 : 70) : (opening ? 400 : 240),
      easing: opening ? "cubic-bezier(0.32, 0.68, 0.3, 1)" : "cubic-bezier(0.45, 0, 0.65, 1)",
      fill: "both",
    });
    animation = motion;
    await motion.finished.catch(() => {});
    if (motion !== animation) return;
    motion.cancel();
    animation = null;
    if (!opening) {
      close();
      return;
    }

    document.documentElement.classList.add("has-about-overlay");
    setPhase("open");
    view.root.querySelector('[aria-current="page"]').focus({ preventScroll: true });
  }

  function synchronize() {
    const current = data();
    if (!current) {
      if (phase === "opening" || phase === "open") {
        document.documentElement.classList.remove("has-about-overlay");
        transition(false);
      }
      return;
    }

    ensure();
    const back = current.trail.length > 1 ? api.route(current.trail.at(-2), current.base) : current.base;
    view.setView(current.trail.at(-1), current.base, back);
    if (!dialog.open) {
      lock(anchor);
      dialog.showModal();
      view.resume();
    }
    if (phase === "closed" || phase === "closing") transition(true);
  }

  function quizReady() {
    const panel = source.querySelector(".quiz-panel");
    if (!panel || panel.dataset.loadState === "error" || (panel.dataset.loadState === "ready" && panel.dataset.busy !== "true")) return Promise.resolve(panel?.dataset.loadState !== "error");
    if (!quizWait) quizWait = new Promise(resolve => {
      const idle = () => {
        if (panel.dataset.loadState !== "error" && (panel.dataset.loadState !== "ready" || panel.dataset.busy === "true")) return;
        window.removeEventListener("quiz:idle", idle);
        quizWait = null;
        resolve(panel.dataset.loadState !== "error");
      };
      window.addEventListener("quiz:idle", idle);
    });
    return quizWait;
  }

  document.addEventListener("click", async event => {
    const link = event.target.closest("a.image-slot[href]");
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (dialog?.contains(link)) {
      event.preventDefault();
      const current = data();
      if (!current || returning) return;
      if (link.classList.contains("is-active")) back();
      else {
        const trail = [...current.trail, link.dataset.aboutView];
        history.pushState({ ...history.state, [key]: { ...current, trail } }, "", api.route(trail.at(-1), current.base));
        synchronize();
      }
      return;
    }
    const url = new URL(link.href);
    if (url.origin !== location.origin || url.pathname !== "/html/about.html") return;
    event.preventDefault();
    const request = ++intent;
    if (!await quizReady()) { location.assign(link.href); return; }
    if (request !== intent) return;
    const base = api.sourceRoute(location.href, location.href);
    if (!base) return;
    anchor = link;
    const trail = [api.viewName(url.searchParams.get("view"))];
    history.replaceState({ ...history.state, [key]: { owner, base, trail: [] } }, "", base);
    history.pushState({ ...history.state, [key]: { owner, base, trail } }, "", api.route(trail[0], base));
    synchronize();
  });
  window.addEventListener("popstate", () => { intent += 1; returning = false; synchronize(); });
  window.addEventListener("pageshow", event => { if (event.persisted) synchronize(); });
  reduced.addEventListener("change", () => animation?.finish());
})();
