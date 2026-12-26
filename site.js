/* Header menus are plain <details>, so they work without this file. It closes them like menus. */
const menus = [...document.querySelectorAll("details[data-menu]")];
menus.forEach(menu => {
  menu.addEventListener("toggle", () => { if (menu.open) menus.forEach(other => { if (other !== menu) other.open = false; }); });
  menu.addEventListener("focusout", event => { if (event.relatedTarget && !menu.contains(event.relatedTarget)) menu.open = false; });
  menu.addEventListener("keydown", event => {
    if (event.key === "Escape" && menu.open) {
      event.stopPropagation();
      menu.open = false;
      menu.querySelector("summary").focus();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      menu.open = true;
      const links = [...menu.querySelectorAll("a")], at = links.indexOf(document.activeElement);
      const next = event.key === "ArrowDown" ? at + 1 : at < 0 ? links.length - 1 : at - 1;
      links[(next + links.length) % links.length].focus();
    }
  });
});
document.addEventListener("pointerdown", event => menus.forEach(menu => { if (menu.open && !menu.contains(event.target)) menu.open = false; }));
