# Less Serious: the Mario / Yoshi visual system

This is the design contract for the alternate portfolio, not the classic site. Think **a personal website built out of a small SNES-era toy box**, not a console emulator, a game menu over every page, or a marketing site with a sprite pasted on top.

## What works on Gabin's site

[The live home](https://gabin.gay/) pairs a few conversational paragraphs on the left with four tiles on the right. The right-side board uses a three-by-two unit grid: Experience spans the first two squares in the top row, Blog spans the height of the last column, and Photos and Projects take one square each below. On phones the intro comes first and the board becomes a two-by-two grid.

- **The intro is the content.** Real sentences and inline links replace a hero headline, mission statement, CTA row and badge cloud. The first paragraph sounds like a person.
- **Tile sizes carry meaning.** The tiles have shared geometry but do not contain identical headings, blurbs, buttons and icons. An illustration can carry a tile when the label is already clear.
- **Each tile gets one visual joke.** A paper stack opens, an image comes into view, illustrations can be played with. In our version movement is optional, brief and local; every route is just a link.
- **One authorial voice.** Gabin's own lettering, small drawings, accents and copy belong together. We borrow the economy and spatial structure, not his CSS, font, flowers, copy or photos.
- **The edges stay quiet.** The nav and footer stay small so the home feels like his space, not a product funnel. [Source and documented interactions](https://github.com/Gabouin/gabin.gay).

## Mario and Yoshi: use each reference for a different job

| Reference | Rule to borrow | Do not copy |
|---|---|---|
| [Super Mario World, map screen, manual p. 5](https://www.nintendo.co.jp/clvs/manuals/common/pdf/CLV-P-SAAAE.pdf#page=6) | Distinct landmarks, clean foreground/background separation, one boundary line between walkable land and decoration. | The original map geometry, rips, HUD counters, or game logo. |
| [Yoshi's Island, level-select screen, manual p. 10](https://www.nintendo.co.jp/clvs/manuals/common/pdf/CLV-P-SADJE.pdf#page=10) | A few strong painted surfaces, compact destinations, one obvious highlight and visible alternate states. | The hand cursor graphic, level numbers, scores, locked worlds, or controller gates. |
| [Super Mario All-Stars, select screen](https://snescentral.com/screenshots.php?id=0179&num=1) | The state is readable from position and shape, not only from color. A label belongs to its object. | Mandatory carousels, selection animations that delay opening, or game sounds. |
| [Nintendo developer interview](https://www.nintendo.com/en-gb/News/2017/October/Nintendo-Classic-Mini-SNES-developer-interview-Volume-5-Super-Mario-World-and-Super-Mario-World-2-Yoshi-s-Island-1290850.html) | Treat hand-drawn shapes as the source, then reduce them to a small palette. Simpler clusters beat procedural noise. | A filter or generic texture that pretends to be hand drawn. |
| [Jeremy's profile art](https://github.com/jeremy341/jeremy341/tree/2be50cd) and 88×31 badge | Reuse the palette, outline grid, warm soil, small prop silhouettes and letter proportions. | Enlarging the exact GitHub banner into another hero. |

## How it translates

Home is a title screen: the carved name sign, a four-line menu, question blocks that give a coin, and Yoshi on the grass. The bar on top holds the way back to the classic site, the languages and the sound. Work is the level select, a project is a level, and the other pages are panels in the same landscape.

### One pixel size

Everything drawn in the world uses `--u`, the size of one art pixel (`pixel-sky.css`; `yoshi-game.ts` keeps the same table): 2px on phones and screens up to 600px high, 3px from 760px wide, 4px from 1400 wide and 860 high, 5px from 1800 wide and 860 high, 6px from 2560 wide and 1200 high. Scenery is placed in whole tiles from the edges or the centre, never in percent. Interface art uses `--ui`.

### The land

From back to front: sky and clouds, `range-far` (mountains), `range-mid` (woods), `range-near` (hedge), hills and bushes, pipe and Yoshi, turf. All of it is drawn by `tools/make-less-serious-scene.py`; edit the script, not the PNGs.

### Levels

- Level Select: a 1440px panel at 1920. Every project shows a real picture. All details share one cell, so the button never moves, and the choice waits 80ms for a pointer that is only passing.
- Panels: 1200px for a project (text 712, notes 320), 960 for other pages, 800 below 1400.
- A project has a level bar with its number, a coin per chapter and a flag. From 1800px the ground stays in view and Yoshi's egg rolls to the flag as you read. Yoshi himself stays at the edge, because at 5px he would cover the text.
- Pages are joined by a 350ms wipe; reduced motion gets none.

### Color roles

32 colours, defined in `tools/make-less-serious-scene.py`. Brand logos are exempt.

| Group | Colours |
|---|---|
| Ink | `#14182e` `#4a2412` `#0e2b12` |
| Paper and grey | `#fff9e9` `#728191` `#bac4cf` |
| Sky | `#5d93fd` `#9cc4ff` `#d6ecff` |
| Green | `#1c5c3a` `#2f8f2a` `#5ccb3c` `#b4ec5e` |
| Earth | `#8a450c` `#b8672a` `#e0a05a` `#ffe0af` |
| Gold | `#f0b020` `#fff06a` |
| Red | `#6a1a2c` `#b62c38` `#f2483b` |
| Orange and haze | `#e8821e` `#7fc4b4` |
| Night (`#232a55` and `#3a4a8a` also shade panels) | `#232a55` `#3a4a8a` `#6a7cc0` `#1f4048` `#2f6a55` `#5f9a6a` `#5a3a4e` `#8a5a58` |

No pure black: an outline is the darkest colour of its own material. Light comes from the top left. No checkerboard dithering.

Use roughly three tones per depicted material: face, lit edge, lower edge. Keep bright color inside the scene and the tiles. Paper does not need a gradient, border or shadow. Preserve dark-on-light contrast where live text sits over art.

### Type and shapes

- **Less Serious Pixel** is the local face generated by `tools/make-less-serious-font.py` from the banner's small-letter grid with a calmer, single-stroke display alphabet on a shared baseline. Use it for the greeting, controls, labels and headings. Prefer discrete pixel-friendly sizes around 16, 24, 32 and 48 CSS px. Body copy keeps the existing legible reading faces; never rasterize articles or navigation text.
- Think in multiples of 2 px for stroke widths and 4 px for space. Draw sprites at native resolution with a small number of values; use nearest-neighbor scaling at integer multiples. Good units: 8×8 terrain, 16×16 composited tiles, 12–24 native pixels for small props. Keep photos, real project screenshots and charts crisp but unpixelated.
- Tile border = dark line, upper inset highlight, darker lower inset edge. Labels remain visible on a flat high-contrast tab. Leave whitespace inside art; don't add a subtitle, tag and badge to every square.
- Landscape has a baseline. Yoshi's feet, apple, and ground belong to the same plane. Reserve the sheet as reference; only use project-owned or cleared assets in production, not ripped screenshots or Nintendo ROM assets.

### Interaction and responsive rules

- Default: label and subject visible. Pointer/focus: a small object reacts or reveals a little more; focus gets a real outline. Pressed: edge reverses, no new layer. Nothing in the background moves except the slow clouds, and they stop under reduced motion. No sound without a click.
- Use a brief stepped movement, roughly 120–180 ms, 4–12 px travel for props; make it optional under reduced motion. On touch the first tap opens the actual destination. Never hide necessary instructions in hover.
- Breakpoints are 760, 1000, 1400 and 1800, as in the classic edition. Narrow screens get fewer props.
- Keep labels live, nav and focus order semantic, hit zones at least 44 CSS px, and prose outside decoration. Verify English and German, 320 px width, keyboard and touch, reduced motion, and browser zoom. Check links in both directions.

### Apply this to deeper pages

Carry the home palette through each inside page: paper, dashed dividers, live pixel titles and one small motif. Work uses grouped lists and the original project case studies. Blog keeps the same articles and readable body type. About includes the established badge wall. The footer keeps the main three destinations and tucks Contact, Certificates, CV and Now into More pages. The classic switch and EN/DE controls preserve the current page. The classic edition remains the search canonical for interiors.

If a new component looks as though it came from a dashboard template, remove the chrome first. A name, a clear link, and one authored detail should do most of the work.

## Public artwork and the lost-page game

Everything listed above is drawn for this site. One exception is still public: `public/jerrys-world/smw/atlas.png`, the sheet the 404 game uses, holds Super Mario World sprites. It is in Git and it ships with the build. Do not add to it or use it anywhere else; it should be replaced with original characters. Yoshi, too, is a drawing of a Nintendo character.

The five optional CC0 music recordings are credited in the public music folder; the site defaults to its own synthesized loop.
