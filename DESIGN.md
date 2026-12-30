# Design

## Idea
A desk of paper: a warm dotted background, a floating pill-shaped top bar, white sheets for reading and a soft colour for each project. Home shows the name, a short focus line, the latest post, every project as a card and recent writing. All styles are in `src/styles/site.css`.

## Tokens
- Paper `#faf7f1` with `#d8d0c0` dots on a 22px grid; sheets `#fffefb`.
- Ink `#1d1b22`, muted `#5c5866`, lines `#e4ddce`, accent `#2f47c9`.
- Card colours: sky, mint, butter, peach, lilac, rose. Text on them stays ink.
- Type: Bricolage Grotesque for headings, Figtree for text, Geist Mono for code and tool names.
- Shape: 22px radius, soft warm shadows.

## Layout
Content is at most 1120px wide. Project cards use a six-column grid with alternating widths, two columns below 900px and one below 640px. Project pages keep the record and outline in a sticky left column from 960px.

## Motion
Small lifts and tilts on hover only. Nothing loops, and `prefers-reduced-motion` turns movement off.
