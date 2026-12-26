/* This portal is part of Scholar Hub now. Old github.io links go on to the same week, topic or page there.
   Nothing moves when Scholar Hub does not answer, or when this browser holds writing that was made at the old
   address: a browser keeps such writing for one address only, so it could not be seen on the new one. */
(() => {
  if (location.hostname !== "shiva-yadav-ds.github.io" || window.top !== window) return;
  const file = location.pathname.split("/").slice(2).join("/").replace(/^index\.html$/, "");
  const target = `https://iitm-scholar-hub.pages.dev/notes/weekwise-MLT/${file}${location.search}${location.hash}`;
  let writing = false;
  try { writing = Object.keys(localStorage).some(key => key.startsWith("mlt-notes-")); } catch { /* storage is off */ }
  if (writing) {
    const show = () => {
      const line = Object.assign(document.createElement("p"), { className: "moved" });
      line.append("This portal has a new address on Scholar Hub. The writing you made on these PDFs stays here, in this browser. ", Object.assign(document.createElement("a"), { href: target, textContent: "Open the new address" }));
      document.body.prepend(line);
    };
    if (document.body) show(); else addEventListener("DOMContentLoaded", show);
    return;
  }
  const wait = new AbortController();
  setTimeout(() => wait.abort(), 5000);
  fetch(target.split("#")[0], { method: "HEAD", signal: wait.signal })
    .then(answer => { if (answer.ok) location.replace(target); })
    .catch(() => { /* stay here: everything works at this address too */ });
})();
