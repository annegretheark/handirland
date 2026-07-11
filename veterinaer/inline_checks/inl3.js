
/* Tale til tekst i journalfeltene. Lagrer ingen lydfil. */
let vetTaleRecognition = null;
let vetAktivtTaleFelt = null;
function startTale(feltId) {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) { alert("Talegjenkjenning støttes ikke i denne nettleseren. Bruk Chrome eller Edge."); return; }
  if (vetTaleRecognition) { try { vetTaleRecognition.stop(); } catch(e) {} }
  vetAktivtTaleFelt = document.getElementById(feltId);
  if (!vetAktivtTaleFelt) return;
  vetTaleRecognition = new SpeechRecognition();
  vetTaleRecognition.lang = "no-NO";
  vetTaleRecognition.continuous = true;
  vetTaleRecognition.interimResults = false;
  vetTaleRecognition.onresult = function(event) {
    let tekst = "";
    for (let i = event.resultIndex; i < event.results.length; i++) tekst += event.results[i][0].transcript + " ";
    const gammel = vetAktivtTaleFelt.value || "";
    vetAktivtTaleFelt.value = gammel + (gammel && !gammel.endsWith(" ") ? " " : "") + tekst;
    vetAktivtTaleFelt.dispatchEvent(new Event("input", { bubbles:true }));
  };
  vetTaleRecognition.start();
}
function stoppTale() { if (vetTaleRecognition) { try { vetTaleRecognition.stop(); } catch(e) {} } }
window.startTale = startTale;
window.stoppTale = stoppTale;
