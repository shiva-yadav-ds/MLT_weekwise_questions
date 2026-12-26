/* Light or dark: the visitor's choice, or what the device asks for. It runs in <head>, before the first paint,
   and is used by the pages and by the PDF reader inside them. Scholar Hub keeps the choice under the same key,
   so at its address one choice covers the whole site. A choice made in another tab or in the reader follows here. */
(() => {
  const KEY = "iitm-scholar-hub-theme-v2", device = matchMedia("(prefers-color-scheme: dark)"), root = document.documentElement;
  const saved = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  let choice = saved();
  function apply() {
    const dark = choice === "dark" || (choice !== "light" && device.matches);
    root.classList.add("theme-change");            // buttons do not fade from one theme to the other
    root.dataset.theme = dark ? "dark" : "light";
    getComputedStyle(root).color;                  // the new colours are in place: fades may come back
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("theme-change")));
    const bar = document.querySelector('meta[name="theme-color"]');
    if (bar) bar.content = dark ? "#10181c" : "#f7f8f5";
    document.querySelectorAll("[data-theme-toggle]").forEach(button => {
      button.title = dark ? "Light mode" : "Dark mode";
      button.setAttribute("aria-label", button.title);
    });
  }
  apply();
  document.addEventListener("DOMContentLoaded", apply);
  device.addEventListener?.("change", apply);
  addEventListener("storage", event => { if (event.key === KEY || event.key === null) { choice = saved(); apply(); } });
  document.addEventListener("click", event => {
    if (!event.target.closest?.("[data-theme-toggle]")) return;
    choice = root.dataset.theme === "dark" ? "light" : "dark";
    try { localStorage.setItem(KEY, choice); } catch { /* storage is off: it lasts until the page is left */ }
    apply();
  });
})();
