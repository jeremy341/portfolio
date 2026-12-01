import { getContent, routesFor } from "./content";
import { langs, otherPath, url, type Lang } from "./i18n";

const projectLogos: Record<string, string> = {
  mira: "/jerrys-world/logos/mira.svg",
  poorup: "/jerrys-world/logos/poorup.svg",
  abivault: "/jerrys-world/logos/abivault.svg",
  fluidicstudio: "/jerrys-world/logos/fluidicstudio.svg",
  torchvk: "/jerrys-world/logos/torchvk.svg",
  "mobilenet-on-fpga": "/jerrys-world/logos/mobilenet-on-fpga.svg",
};

export const pixelProjectLogo = (slug: string) => projectLogos[slug];

export function pixelUrl(lang: Lang, path = "/"): string {
  return url(lang, "/jerrys-world" + path);
}

export function pixelPaths() {
  return langs.flatMap((lang) => {
    const { projects, posts } = getContent(lang);
    const routes = [
      "work", "blog", "about", "contact", "certificates", "cv", "now",
      ...projects.map(({ slug }) => "work/" + slug),
      ...posts.map(({ slug }) => "blog/" + slug),
    ];
    return routes.map((previous) => ({
      params: { lang: lang === "en" ? undefined : lang, previous },
      props: { lang, path: "/" + previous + "/" },
    }));
  });
}

const routeCache = new Map<Lang, Set<string>>();

export function pixelLink(lang: Lang, href: string): string {
  if (!href.startsWith("/") || href.startsWith("//")) return href;
  const match = /^([^?#]+)(.*)$/.exec(href);
  if (!match) return href;
  const [, base, suffix] = match;
  const path = otherPath(base, "en");
  const normalized = path.endsWith("/") ? path : path + "/";
  let routes = routeCache.get(lang);
  if (!routes) {
    routes = new Set([...routesFor(lang).map(({ href }) => otherPath(href, "en")), "/now/"]);
    routeCache.set(lang, routes);
  }
  return routes.has(normalized) ? pixelUrl(lang, normalized) + suffix : href;
}

export function pixelHtml(lang: Lang, html: string): string {
  return html.replace(/(\shref=")(\/[^"]*)(")/g, (_, open, path, close) => open + pixelLink(lang, path) + close);
}
