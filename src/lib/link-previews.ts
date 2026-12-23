import { getContent } from "./content";
import { outsidePreviews } from "./glossary";
import { ui, url, type Lang } from "./i18n";
import { pixelUrl } from "./pixel-portfolio";
import { site } from "./site";

/** Shared preview content for both portfolio editions. */
export function linkPreviews(lang: Lang) {
  const { projects } = getContent(lang);
  const projectImages: Record<string, string | undefined> = {
    poorup: projects.find((p) => p.slug === "poorup")?.figures[0]?.src.src,
    abivault: "/previews/abivault-dashboard-1920.webp",
    mira: "/previews/mira-dashboard.webp",
    fluidicstudio: "/previews/fluidicstudio.webp",
  };
  const entries = projects.flatMap((p) => {
    const path = `/work/${p.slug}/`;
    const preview = { title: p.name, text: p.summary, image: projectImages[p.slug] };
    return [[url(lang, path), preview], [pixelUrl(lang, path), preview]];
  });
  const cv = { title: ui[lang].cvTitle, text: ui[lang].cvDescription(site.name) };
  return { ...Object.fromEntries(entries), [url(lang, "/cv/")]: cv, [pixelUrl(lang, "/cv/")]: cv, ...outsidePreviews(lang) };
}
