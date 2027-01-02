import { getImage } from "astro:assets";
import { asset } from "./cdn";
import { getContent } from "./content";
import { outsidePreviews } from "./glossary";
import { ui, url, type Lang } from "./i18n";
import { site } from "./site";

/** Shared preview content for both portfolio editions. */
export async function linkPreviews(lang: Lang) {
  const { projects } = getContent(lang);
  // Poorup shows its own first figure, cut to the size of a preview card.
  const poorup = projects.find((p) => p.slug === "poorup")?.figures[0]?.src;
  const projectImages: Record<string, string | undefined> = {
    poorup: poorup && (await getImage({ src: poorup, width: 720, format: "webp" })).src,
    abivault: "/previews/abivault-dashboard-1920.webp",
    mira: "/previews/mira-dashboard.webp",
    fluidicstudio: "/previews/fluidicstudio.webp",
  };
  const entries = projects.flatMap((p) => {
    const path = `/work/${p.slug}/`;
    const preview = { title: p.name, text: p.summary, image: projectImages[p.slug] };
    return [[url(lang, path), preview]];
  });
  const cv = { title: ui[lang].cvTitle, text: ui[lang].cvDescription(site.name) };
  const all: Record<string, { title: string; text: string; image?: string }> = { ...Object.fromEntries(entries), [url(lang, "/cv/")]: cv, ...outsidePreviews(lang) };
  return Object.fromEntries(Object.entries(all).map(([href, preview]) => [href, preview.image ? { ...preview, image: asset(preview.image) } : preview]));
}
