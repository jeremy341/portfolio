# Design

## Idea
Bricks on a dotted baseplate: a light background, a top bar made of bricks, white sheets for reading and a soft colour for each project. The home hero is split: a short spoken intro whose underlined phrases match brick builds beside it, which can be dragged and open projects or the latest post. Then every project as a card and recent writing. The builds are rendered by `tools/brick-art.mjs`. All styles are in `src/styles/site.css`.

## Tokens
- Background `#f3f4f0` with `#c3c7c4` dots on a 22px grid; sheets `#ffffff`.
- Ink `#1b2a34`, muted `#545f66`, lines `#dde0db`, accent `#0a5cb8`.
- Card colours: sky, mint, butter, peach, lilac, rose. Text on them stays ink.
- Type: Bricolage Grotesque for headings, Figtree for text, Geist Mono for code and tool names.
- Shape: 14px radius, flat shadows.

## Layout
Content is at most 1120px wide. Project cards use a six-column grid with alternating widths, two columns below 900px and one below 640px. Project pages keep the record and outline in a sticky left column from 960px.

## Motion
Small lifts and tilts on hover only. Nothing loops, and `prefers-reduced-motion` turns movement off.
