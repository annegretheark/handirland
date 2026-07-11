(function(){
  "use strict";

  const __vetNativeInnerHTML = (typeof Element !== "undefined" && Element.prototype)
    ? Object.getOwnPropertyDescriptor(Element.prototype, "innerHTML")
    : null;
  const __vetNativeOuterHTML = (typeof Element !== "undefined" && Element.prototype)
    ? Object.getOwnPropertyDescriptor(Element.prototype, "outerHTML")
    : null;

  function nativeSetInnerHTML(el, html){
    if (__vetNativeInnerHTML && __vetNativeInnerHTML.set) {
      __vetNativeInnerHTML.set.call(el, String(html == null ? "" : html));
    } else {
      el.textContent = String(html == null ? "" : html);
    }
  }

  function nativeGetInnerHTML(el){
    if (__vetNativeInnerHTML && __vetNativeInnerHTML.get) return __vetNativeInnerHTML.get.call(el);
    return el ? el.textContent || "" : "";
  }

  function esc(v){
    return String(v == null ? "" : v)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  function safeUrl(v){
    const s = String(v == null ? "" : v).trim();
    if (!s) return "";
    if (/^(https?:|blob:)/i.test(s)) return s;
    if (/^data:image\/(png|jpeg|jpg|gif|webp);base64,/i.test(s)) return s;
    if (/^(mailto:|tel:)/i.test(s)) return s;
    if (/^(\/|\.\/|\.\.\/|#)/.test(s)) return s;
    return "";
  }

  const BLOCKED_TAGS = new Set([
    "script", "iframe", "object", "embed", "applet", "base", "meta", "link",
    "frame", "frameset", "svg", "math"
  ]);
  const URL_ATTRS = new Set(["href", "src", "action", "formaction", "poster", "xlink:href"]);
  const BLOCKED_ATTRS = new Set(["srcdoc"]);

  function cleanNode(node){
    if (!node) return;
    if (node.nodeType === 1) {
      const tag = String(node.tagName || "").toLowerCase();
      if (BLOCKED_TAGS.has(tag)) {
        node.remove();
        return;
      }
      Array.from(node.attributes || []).forEach((attr) => {
        const name = String(attr.name || "").toLowerCase();
        const value = String(attr.value || "");
        if (BLOCKED_ATTRS.has(name)) {
          node.removeAttribute(attr.name);
          return;
        }
        // Bevar eksisterende onclick/onchange-handlere i denne eldre appen.
        // Full CSP uten inline-handlere krever omskriving av hele UI-et; denne reparasjonen
        // prioriterer at journal, pasientliste og fakturavisning fungerer igjen.
        if (name.startsWith("on")) {
          return;
        }
        if (URL_ATTRS.has(name)) {
          const ok = safeUrl(value);
          if (!ok) node.removeAttribute(attr.name);
          else node.setAttribute(attr.name, ok);
        }
        if (name === "style" && /expression\s*\(|javascript\s*:|url\s*\(\s*['\"]?\s*javascript:/i.test(value)) {
          node.removeAttribute(attr.name);
        }
      });
    }
    Array.from(node.childNodes || []).forEach(cleanNode);
  }

  function sanitizeHtml(html){
    const s = String(html == null ? "" : html);
    if (!/[<>&]/.test(s)) return s;
    const template = document.createElement("template");
    // Viktig: bruk native innerHTML her, ikke den beskyttede setteren.
    // Ellers kaller sanitizeHtml -> innerHTML-setter -> sanitizeHtml i sirkel
    // og appen krasjer med "Maximum call stack size exceeded".
    nativeSetInnerHTML(template, s);
    cleanNode(template.content);
    return nativeGetInnerHTML(template);
  }

  function setText(id, value){
    const el = typeof id === "string" ? document.getElementById(id) : id;
    if (el) el.textContent = String(value == null ? "" : value);
  }

  function installSinkGuards(){
    if (window.__vetXssSinkGuardsInstalled) return;
    window.__vetXssSinkGuardsInstalled = true;

    try {
      const desc = __vetNativeInnerHTML;
      if (desc && desc.set && desc.get) {
        Object.defineProperty(Element.prototype, "innerHTML", {
          configurable: true,
          enumerable: desc.enumerable,
          get: desc.get,
          set: function(value){ desc.set.call(this, sanitizeHtml(value)); }
        });
      }
    } catch(e) {}

    try {
      const descOuter = __vetNativeOuterHTML;
      if (descOuter && descOuter.set && descOuter.get) {
        Object.defineProperty(Element.prototype, "outerHTML", {
          configurable: true,
          enumerable: descOuter.enumerable,
          get: descOuter.get,
          set: function(value){ descOuter.set.call(this, sanitizeHtml(value)); }
        });
      }
    } catch(e) {}

    try {
      const oldInsert = Element.prototype.insertAdjacentHTML;
      Element.prototype.insertAdjacentHTML = function(position, text){
        return oldInsert.call(this, position, sanitizeHtml(text));
      };
    } catch(e) {}

    try {
      const oldWrite = document.write.bind(document);
      document.write = function(){
        const html = Array.from(arguments).join("");
        return oldWrite(sanitizeHtml(html));
      };
    } catch(e) {}

    try {
      const oldWriteln = document.writeln.bind(document);
      document.writeln = function(){
        const html = Array.from(arguments).join("") + "\n";
        return oldWriteln(sanitizeHtml(html));
      };
    } catch(e) {}
  }

  window.vetEsc = window.vetEsc || esc;
  window.esc = window.esc || esc;
  window.htmlEscape = window.htmlEscape || esc;
  window.vetSafeUrl = window.vetSafeUrl || safeUrl;
  window.vetSetText = window.vetSetText || setText;
  window.vetSanitizeHtml = window.vetSanitizeHtml || sanitizeHtml;
  installSinkGuards();
})();
