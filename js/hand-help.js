(function () {
  "use strict";

  function $(id) { return document.getElementById(id); }

  function showMessage(text) {
    var msg = $("loginMelding");
    if (!msg) return;
    msg.textContent = text;
    msg.classList.add("info");
  }

  function openHelp() {
    var existing = $("handHelpModal");
    if (existing) {
      existing.classList.remove("skjult");
      var first = existing.querySelector("button, a");
      if (first) first.focus();
      return;
    }

    var modal = document.createElement("div");
    modal.id = "handHelpModal";
    modal.className = "hand-help-modal";
    modal.innerHTML =
      '<div class="hand-help-box" role="dialog" aria-modal="true" aria-labelledby="handHelpTitle">' +
      '<button type="button" class="hand-help-close" id="handHelpClose" aria-label="Lukk hjelp">&times;</button>' +
      '<h2 id="handHelpTitle">Hjelp til innlogging</h2>' +
      '<p>Bruk e-posten du er registrert med i systemet. Administrator kan endre e-post og tilgang ved behov.</p>' +
      '<div class="hand-help-actions">' +
      '<a class="hand-help-primary" href="brukerdokumentasjon.html" target="_blank" rel="noopener">Åpne brukerveiledning</a>' +
      '<button type="button" class="hand-help-secondary" data-login-focus-email>Fyll inn e-post</button>' +
      '<button type="button" class="hand-help-secondary" data-login-reset>Send passordlenke</button>' +
      '</div>' +
      '<h3>Vanlige løsninger</h3>' +
      '<ul>' +
      '<li>Sjekk at e-postadressen er skrevet uten mellomrom.</li>' +
      '<li>Bruk «Glemt passord» hvis passordet ikke virker.</li>' +
      '<li>Huk av «Logg inn som admin» bare når brukeren faktisk har admin-tilgang.</li>' +
      '<li>Kontakt systemadministrator hvis du mangler moduler eller firma-tilgang.</li>' +
      '</ul>' +
      '</div>';

    document.body.appendChild(modal);
    $("handHelpClose").addEventListener("click", closeHelp);
    modal.addEventListener("click", function (event) {
      if (event.target === modal) closeHelp();
      if (event.target && event.target.matches("[data-login-focus-email]")) {
        closeHelp();
        var email = $("loginEpost");
        if (email) email.focus();
      }
      if (event.target && event.target.matches("[data-login-reset]")) {
        closeHelp();
        var reset = $("glemtPassordKnapp");
        if (reset) reset.click();
        else showMessage("Skriv inn e-post og bruk Glemt passord.");
      }
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") closeHelp();
    });
  }

  function closeHelp() {
    var modal = $("handHelpModal");
    if (modal) modal.classList.add("skjult");
  }

  function togglePassword() {
    var input = $("loginPassord");
    var btn = $("visPassordKnapp");
    if (!input || !btn) return;
    var visible = input.type === "text";
    input.type = visible ? "password" : "text";
    btn.textContent = visible ? "Vis passord" : "Skjul passord";
  }

  function injectLoginHelp() {
    var login = $("loginSide");
    if (!login || login.dataset.helpReady === "1") return;
    login.dataset.helpReady = "1";

    var pass = $("loginPassord");
    if (pass && !$("visPassordKnapp")) {
      var showBtn = document.createElement("button");
      showBtn.id = "visPassordKnapp";
      showBtn.type = "button";
      showBtn.className = "secondary login-small-help";
      showBtn.textContent = "Vis passord";
      showBtn.addEventListener("click", togglePassword);
      pass.insertAdjacentElement("afterend", showBtn);
    }

    if (!$("loginHelpBox")) {
      var box = document.createElement("div");
      box.id = "loginHelpBox";
      box.className = "login-help-box";
      box.innerHTML =
        '<strong>Trenger du hjelp?</strong>' +
        '<div class="login-help-grid">' +
        '<a href="brukerdokumentasjon.html" target="_blank" rel="noopener">Brukerveiledning</a>' +
        '<button type="button" data-open-help>Hjelp til innlogging</button>' +
        '</div>';
      var melding = $("loginMelding");
      if (melding) melding.insertAdjacentElement("beforebegin", box);
      else login.appendChild(box);
    }

    login.addEventListener("keydown", function (event) {
      if (event.key === "Enter") {
        var active = document.activeElement;
        if (active && (active.id === "loginEpost" || active.id === "loginPassord")) {
          event.preventDefault();
          var btn = $("loginKnapp");
          if (btn) btn.click();
        }
      }
    });
  }

  function addFloatingHelp() {
    if ($("handHelpButton")) return;
    var btn = document.createElement("button");
    btn.id = "handHelpButton";
    btn.type = "button";
    btn.className = "hand-help-button";
    btn.textContent = "?";
    btn.title = "Hjelp";
    btn.setAttribute("aria-label", "Åpne hjelp");
    btn.addEventListener("click", openHelp);
    document.body.appendChild(btn);
  }

  document.addEventListener("click", function (event) {
    var trigger = event.target.closest("[data-open-help]");
    if (!trigger) return;
    event.preventDefault();
    openHelp();
  });

  function init() {
    injectLoginHelp();
    addFloatingHelp();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
  document.addEventListener("handPartialerLastet", init);
  setTimeout(init, 400);
  setTimeout(init, 1200);

  window.handOpenHelp = openHelp;
})();
