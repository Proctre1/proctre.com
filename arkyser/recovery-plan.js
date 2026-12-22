// The sample recovery plan's two buttons of behaviour. Nothing is saved or sent anywhere.
(function () {
  "use strict";
  // Counts ticked items in the step 2 checklist.
  var boxes = document.querySelectorAll("#keys input");
  var out = document.getElementById("keys-progress");
  function count() {
    var n = 0; boxes.forEach(function (b) { if (b.checked) { n++; } });
    out.textContent = n + " of " + boxes.length + " done" + (n === boxes.length ? ". Safe to start restoring." : "");
  }
  if (out) { boxes.forEach(function (b) { b.addEventListener("change", count); }); }
  var print = document.getElementById("print-plan");
  if (print) { print.addEventListener("click", function () { window.print(); }); }
}());
