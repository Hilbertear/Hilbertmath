(function () {
  "use strict";

  const cover = document.querySelector("[data-cover]");
  if (!cover) return;

  const header = document.querySelector(".md-header");
  const shots = cover.querySelectorAll(".hm-stills img");
  const quotes = cover.querySelectorAll(".hm-epigraph a");
  const controls = cover.querySelector(".hm-projection");
  const caption = controls.querySelector("[data-caption]");
  const key = "hilbertmath:cover";

  function updateHeader() {
    header.classList.toggle("is-solid", window.scrollY > 28);
  }
  updateHeader();
  window.addEventListener("scroll", updateHeader, { passive: true });
  window.addEventListener("pageshow", updateHeader);

  function show(rome) {
    cover.dataset.scene = rome ? "rome" : "bamboo";
    quotes[0].hidden = rome;
    quotes[1].hidden = !rome;
    caption.textContent = rome ? "罗马车窗" : "竹海";
  }

  function change() {
    if (controls.hidden) return;
    const rome = cover.dataset.scene !== "rome";
    show(rome);
    try { sessionStorage.setItem(key, cover.dataset.scene); } catch (_) {}
  }

  try { show(sessionStorage.getItem(key) === "rome"); } catch (_) {}
  controls.hidden = false;
  controls.querySelectorAll("button").forEach(button => button.addEventListener("click", change));
  controls.addEventListener("keydown", event => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      change();
    }
  });

  // Only intentional horizontal swipes change the cover. Keep native page scrolling.
  let origin;
  cover.addEventListener("touchstart", event => {
    origin = event.touches.length === 1 && !event.target.closest("a, button") ? event.touches[0] : null;
  }, { passive: true });
  cover.addEventListener("touchcancel", () => { origin = null; });
  cover.addEventListener("touchend", event => {
    if (!origin) return;
    const dx = event.changedTouches[0].clientX - origin.clientX;
    const dy = event.changedTouches[0].clientY - origin.clientY;
    origin = null;
    if (Math.abs(dx) > Math.max(50, 2 * Math.abs(dy))) change();
  }, { passive: true });

  // An unavailable alternate should leave a readable, stationary cover.
  shots.forEach((shot, i) => {
    function fallback() {
      controls.hidden = true;
      show(i === 0);
    }
    if (shot.complete && !shot.naturalWidth) fallback();
    else shot.addEventListener("error", fallback, { once: true });
  });

})();
