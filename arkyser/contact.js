// Shows the public contact address from account-config.js on the privacy page.
(function () {
  "use strict";
  if (!window.arkyserAccount) { return; }
  var to = window.ARKYSER_ACCOUNT.contact, p = document.getElementById("contact"), a = document.createElement("a");
  a.href = "mailto:" + to; a.textContent = to;
  p.replaceChildren(document.createTextNode("Email "), a, document.createTextNode(" about your privacy, or with anything you notice in the beta."));
}());
