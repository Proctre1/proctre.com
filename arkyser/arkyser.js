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
