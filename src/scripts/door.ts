// Switching editions or languages keeps you on the page you are on. The links are built with the
// matching page already; this only carries over what is chosen on the page itself: the section, or
// the filter on Work, which both live in the address after the #.
const links = document.querySelectorAll<HTMLAnchorElement>(".less-serious-entry, .side-main-link, .lang a, .pixel-lang a, .ps-lang a");
for (const link of links) {
  const built = link.href.split("#")[0];
  const carry = () => {
    // The home page's # is left alone: old links to a project (/#mira) are resolved there.
    link.href = location.pathname.replace(/^\/de(?=\/)/, "") === "/" ? built : built + location.hash;
  };
  for (const type of ["pointerdown", "focus", "click"]) link.addEventListener(type, carry, { capture: true });
}
