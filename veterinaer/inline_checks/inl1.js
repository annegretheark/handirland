
/* Rydder gammel direkte-lenke som sender veterinær til feil underside */
(function () {
  if (window.location.hash === "#behandlingSide") {
    history.replaceState(null, document.title, window.location.pathname + window.location.search);
  }
})();
localStorage.setItem("rettilommaValgtModul", "veterinar");
