/* Glow Bliss — terms popup before booking
   Any link to the booking page first asks the visitor to accept the general terms.
   Visitors who open the booking page directly see the same popup there.
   The choice is kept for this browser session only (sessionStorage). */
(function () {
  var VERSION = "2026-11-30b";           // change when the terms change, so everyone accepts again
  var KEY = "gb_terms_ok";
  var EN = (document.documentElement.lang || "nl").slice(0, 2) === "en";

  var T = EN ? {
    title: "Agree before booking",
    intro: "Please read and accept our terms & conditions to continue to the booking form.",
    points: [
      "Cancel or reschedule free of charge up to <strong>24 hours</strong> before.",
      "Cancelling later or not showing up: we may charge <strong>25%</strong> of the treatment price.",
      "Your appointment is only fixed once we have <strong>confirmed</strong> it."
    ],
    read: "Read the terms &amp; conditions", href: "/en/terms.html",
    check: "I have read the terms &amp; conditions and agree.",
    go: "Continue to booking", cancel: "Cancel", home: "/en/"
  } : {
    title: "Akkoord vóór het boeken",
    intro: "Lees en accepteer de algemene voorwaarden om verder te gaan naar het boeken.",
    points: [
      "Kosteloos annuleren of verplaatsen tot <strong>24 uur</strong> vooraf.",
      "Later annuleren of niet komen: we kunnen <strong>25%</strong> van de prijs in rekening brengen.",
      "Je afspraak staat pas vast als wij hem hebben <strong>bevestigd</strong>."
    ],
    read: "Lees de algemene voorwaarden", href: "/voorwaarden.html",
    check: "Ik heb de algemene voorwaarden gelezen en ga akkoord.",
    go: "Verder naar boeken", cancel: "Annuleren", home: "/"
  };

  function accepted() {
    try { return sessionStorage.getItem(KEY) === VERSION; } catch (e) { return window.__gbTermsOk === VERSION; }
  }
  function remember() {
    window.__gbTermsOk = VERSION;
    try { sessionStorage.setItem(KEY, VERSION); } catch (e) {}
  }
  window.gbTermsAccepted = accepted;

  function isBookingUrl(href) {
    try { return /\/book\.html$/.test(new URL(href, location.href).pathname); } catch (e) { return false; }
  }
  var onBookingPage = /\/book\.html$/.test(location.pathname);

  var modal, lastFocus, target;

  function build() {
    modal = document.createElement("div");
    modal.className = "tg-backdrop";
    modal.hidden = true;
    modal.innerHTML =
      '<div class="tg-dialog" role="dialog" aria-modal="true" aria-labelledby="tgTitle" aria-describedby="tgIntro">' +
        '<h2 id="tgTitle">' + T.title + '</h2>' +
        '<p id="tgIntro">' + T.intro + '</p>' +
        '<ul class="tg-points">' + T.points.map(function (p) { return "<li>" + p + "</li>"; }).join("") + '</ul>' +
        '<p><a class="tg-read" href="' + T.href + '" target="_blank" rel="noopener">' + T.read + ' <span aria-hidden="true">↗</span></a></p>' +
        '<label class="tg-check"><input type="checkbox" id="tgCheck"/> <span>' + T.check + '</span></label>' +
        '<div class="tg-actions">' +
          '<button type="button" class="btn-book tg-go" id="tgGo" disabled>' + T.go + '</button>' +
          '<button type="button" class="tg-cancel" id="tgCancel">' + T.cancel + '</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(modal);

    var check = modal.querySelector("#tgCheck");
    var go = modal.querySelector("#tgGo");
    check.addEventListener("change", function () { go.disabled = !check.checked; });
    go.addEventListener("click", function () {
      if (!check.checked) return;
      remember();
      close();
      if (target) window.location.href = target;
    });
    modal.querySelector("#tgCancel").addEventListener("click", cancel);
    modal.addEventListener("click", function (e) { if (e.target === modal) cancel(); });
    modal.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { e.preventDefault(); cancel(); }
      if (e.key === "Tab") {           // keep keyboard focus inside the popup
        var f = modal.querySelectorAll("a[href], input, button:not([disabled])");
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  }

  function open(href) {
    if (!modal) build();
    target = href || null;
    lastFocus = document.activeElement;
    modal.querySelector("#tgCheck").checked = false;
    modal.querySelector("#tgGo").disabled = true;
    modal.hidden = false;
    document.documentElement.classList.add("tg-open");
    setTimeout(function () { modal.querySelector("#tgCheck").focus(); }, 30);
  }
  function close() {
    modal.hidden = true;
    document.documentElement.classList.remove("tg-open");
    if (lastFocus && lastFocus.focus && !onBookingPage) lastFocus.focus();
  }
  function cancel() {
    // On the booking page itself there is nothing to go back to without accepting
    if (onBookingPage && !accepted()) { window.location.href = T.home; return; }
    close();
  }
  window.gbOpenTerms = function () { open(null); };

  // Intercept every link to the booking page
  document.addEventListener("click", function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a || !isBookingUrl(a.href) || accepted()) return;
    if (onBookingPage && new URL(a.href, location.href).pathname === location.pathname) return;
    e.preventDefault();
    open(a.href);
  });

  // Opened the booking page directly (Google, bookmark, shared link)
  if (onBookingPage && !accepted()) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { open(null); });
    else open(null);
  }
})();
