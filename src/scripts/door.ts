// The two doors between the main portfolio and Jerry's World lead back to where you were.
// Each page remembers itself, for this tab only. The door on the other side then opens the last
// page you were on over there; with no such page (you came straight here), it keeps the address
// it was built with, which is the matching page.
//   Main portfolio: .less-serious-entry (the Jerry's World sign)
//   Jerry's World:  .side-main-link (the way back to Jeremy's Work)
const WORLD = /^\/(?:de\/)?jerrys-world(?:\/|$)/;
const side = WORLD.test(location.pathname) ? "world" : "main";
const other = side === "main" ? "world" : "main";
const german = document.documentElement.lang === "de";

const strip = (path: string) => path.replace(/^\/de(?=\/|$)/, "") || "/";
const withLanguage = (path: string) => (german ? "/de" + (path === "/" ? "/" : path) : path);

// The lost-page screen is not a place to come back to.
if (!document.getElementById("nf-title")) {
  try { sessionStorage.setItem(`jd:last-${side}`, strip(location.pathname) + location.search); } catch { /* no memory, no problem */ }
}

let remembered: string | null = null;
try { remembered = sessionStorage.getItem(`jd:last-${other}`); } catch { /* ignore */ }

if (remembered && remembered.startsWith("/") && !remembered.startsWith("//")) {
  const doors = document.querySelectorAll<HTMLAnchorElement>(side === "main" ? ".less-serious-entry:not(.entry-classic)" : ".side-main-link");
  for (const door of doors) door.setAttribute("href", withLanguage(remembered));
}
