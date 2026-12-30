# Design

## Idea
Bricks on a studded baseplate: a light background, a top bar made of bricks, white sheets for reading and a soft colour for each project. The home hero is split: a short spoken intro whose underlined phrases match brick builds beside it, which open projects or the latest post. The page background is a baseplate; With WebGL the home page is a walkable brick town filling the window (`src/scripts/world/`): a house each for Work, Blog and About, the name standing behind them, and the same figure as on About (`src/scripts/figure.ts`), walking like a brick film, with stiff limbs and poses held at 12 a second. The camera is controlled as in a CAD program (wheel zooms, pressed wheel or drag orbits, Shift or right button pans), with first person on a button. `SCENE` in `HomeContent.astro` switches to the two parked alternatives, the diorama and the stacking baseplate. The HTML hero with its rendered pictures stays for screen readers, keyboards and browsers without WebGL. Then every project as a card and recent writing. The builds are rendered by `tools/brick-art.mjs`. All styles are in `src/styles/site.css`.

## Tokens
- Background `#f3f4f0` with studs on a `--stud` grid (18px, 11px on phones); sheets `#ffffff`.
- Ink `#1b2a34`, muted `#414b52`, lines `#dde0db`, accent `#084a94`.
- Card colours: sky, mint, butter, peach, lilac, rose. Text on them stays ink.
- Type: Bricolage Grotesque for headings, Figtree for text, Geist Mono for code and tool names.
- Shape: 4px radius; cards, lists, headings and the footer are bricks with a visible front and left side.

## Layout
Content is at most 1120px wide. Project cards use a six-column grid with alternating widths, two columns below 900px and one below 640px. Project pages keep the record and outline in a sticky left column from 960px.

## Motion
Small lifts and tilts on hover only. Nothing loops, and `prefers-reduced-motion` turns movement off.
