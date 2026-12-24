// Day / Night switch
(function () {
  var root = document.documentElement;
  var btns = document.querySelectorAll(".theme button");
  function paint() { btns.forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.set === root.dataset.theme)); }); }
  btns.forEach(function (b) {
    b.addEventListener("click", function () {
      root.dataset.theme = b.dataset.set;
      try { localStorage.setItem("theme", b.dataset.set); } catch (e) {}
      paint();
    });
  });
  paint();
})();

// Shadow under the pinned menu once the page is scrolled
(function () {
  var h = document.querySelector("header");
  var on = function () { h.classList.toggle("scrolled", window.scrollY > 40); };
  window.addEventListener("scroll", on, { passive: true }); on();
})();

// Menu button on phones. The styles show it only on narrow screens.
(function () {
  var header = document.querySelector("header");
  var btn = header.querySelector(".menu");
  if (!btn) return;
  function set(open) { header.classList.toggle("open", open); btn.setAttribute("aria-expanded", String(open)); btn.textContent = open ? "Close" : "Menu"; }
  btn.addEventListener("click", function () { set(!header.classList.contains("open")); });
  header.querySelector("nav").addEventListener("click", function (e) { if (e.target.closest("a")) set(false); });
  document.addEventListener("click", function (e) { if (!header.contains(e.target)) set(false); });
  document.addEventListener("focusin", function (e) { if (!header.contains(e.target)) set(false); });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape" || !header.classList.contains("open")) return;
    set(false); btn.focus();
  });
})();

// Copy a prompt to the clipboard
document.querySelectorAll("[data-copy]").forEach(function (btn) {
  btn.addEventListener("click", function () {
    var text = document.getElementById(btn.dataset.copy).textContent;
    var label = btn.dataset.label || (btn.dataset.label = btn.textContent);
    var done = function () { btn.textContent = "Copied"; setTimeout(function () { btn.textContent = label; }, 1800); };
    if (navigator.clipboard) { navigator.clipboard.writeText(text).then(done, function () { btn.textContent = "Select and copy"; }); }
    else { btn.textContent = "Select and copy"; }
  });
});
