(function () {
  "use strict";

  const action = document.querySelector('[data-route="start-test"]');
  const pressedClass = "is-touch-pressed";

  action.addEventListener("pointerdown", event => {
    if (event.pointerType === "touch" && event.isPrimary) action.classList.add(pressedClass);
  });

  function resetPress() {
    action.classList.remove(pressedClass);
  }

  function releaseTouch(event) {
    if (event.pointerType === "touch" && event.isPrimary) resetPress();
  }

  window.addEventListener("pointerup", releaseTouch);
  window.addEventListener("pointercancel", releaseTouch);
  window.addEventListener("pagehide", resetPress);
})();
