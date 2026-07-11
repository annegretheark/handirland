// Global sikker escaping brukt av eldre moduler
window.esc = window.esc || function(v){ return String(v == null ? "" : v).replace(/[&<>"']/g, function(ch){ return ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"})[ch] || ch; }); };
window.vetEsc = window.vetEsc || window.esc;
/* Rydder gammel direkte-lenke som sender veterinær til feil underside */
(function () {
  if (window.location.hash === "#behandlingSide") {
    history.replaceState(null, document.title, window.location.pathname + window.location.search);
  }
})();
localStorage.setItem("rettilommaValgtModul", "veterinar");
