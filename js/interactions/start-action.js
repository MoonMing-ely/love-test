(function () {
  "use strict";

  const action = document.querySelector('[data-route="start-test"]');
  const coarseTouch = matchMedia("(hover: none) and (pointer: coarse)");
  let navigationTimer;

  action.addEventListener("click", event => {
    const touch = event.pointerType === "touch" || (event.pointerType == null && coarseTouch.matches);
    if (!touch || event.detail === 0 || event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    event.preventDefault();
    if (navigationTimer !== undefined) return;
    action.classList.add("is-touch-activated");
    navigationTimer = setTimeout(() => location.assign(action.href), 120);
  });

  window.addEventListener("pagehide", () => {
    clearTimeout(navigationTimer);
    navigationTimer = undefined;
  });

  window.addEventListener("pageshow", event => {
    if (!event.persisted) return;
    action.classList.remove("is-touch-activated");
  });
})();
