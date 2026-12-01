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

Home: use the same centered name-and-focus hero and actual topbar as the classic edition. There are no cards or section rows below it. The topbar keeps its desktop and mobile behaviors, with section and search links in Less Serious, and an explicit exit to the classic site. The badge-inspired display face carries the name; on pointer hover its letters hop in discrete steps. The focus line stays readable. The return link uses the classic editor colors and cursor. Original short synthesized cues mark the edition change and different destinations, with a Sound toggle that honors the classic mute preference. A low 320 x 60 terrain strip, painted on the pixel grid in `tools/make-less-serious-terrain.py`, sits behind the layout in separate day and night palettes. No traced Nintendo sprites, generated images or smear effects.

### Color roles

| Role | Token | Where it goes |
|---|---|---|
| Deep green ink | `#0e2b12` | Primary text, art outlines, frame and focus. |
| Soft paper | `#fff9e9` | Home canvas. Reading surfaces can use `#fff8df`. |
| Sky / shine | `#79cdf5` / `#c9ecff` | Atmosphere, About scene and its highlight. |
| Hill / grass | `#8fdc7a` / `#3fae35` | Land, work tile and a darker underside. |
| Soil / shaded soil | `#c9812f` / `#a8641f` | Checker ground and button bottom edge. Not a text color. |
| Gold focus / light | `#fff06a` / `#fff8a8` | Primary controls and active label, with dark ink. |
| Coral paper / shadow | `#fbc3a8` / `#c96e58` | Optional accent only. Red detail comes from the badge. |

Use roughly three tones per depicted material: face, lit edge, lower edge. Keep bright color inside the scene and the tiles. Paper does not need a gradient, border or shadow. Preserve dark-on-light contrast where live text sits over art.

### Type and shapes

- **Less Serious Pixel** is the local face generated by `tools/make-less-serious-font.py` from the banner's small-letter grid with a calmer, single-stroke display alphabet on a shared baseline. Use it for the greeting, controls, labels and headings. Prefer discrete pixel-friendly sizes around 16, 24, 32 and 48 CSS px. Body copy keeps the existing legible reading faces; never rasterize articles or navigation text.
- Think in multiples of 2 px for stroke widths and 4 px for space. Draw sprites at native resolution with a small number of values; use nearest-neighbor scaling at integer multiples. Good units: 8×8 terrain, 16×16 composited tiles, 12–24 native pixels for small props. Keep photos, real project screenshots and charts crisp but unpixelated.
- Tile border = dark line, upper inset highlight, darker lower inset edge. Labels remain visible on a flat high-contrast tab. Leave whitespace inside art; don't add a subtitle, tag and badge to every square.
- Landscape has a baseline. Yoshi's feet, apple, and ground belong to the same plane. Reserve the sheet as reference; only use project-owned or cleared assets in production, not ripped screenshots or Nintendo ROM assets.

### Interaction and responsive rules

- Default: label and subject visible. Pointer/focus: a small object reacts or reveals a little more; focus gets a real outline. Pressed: edge reverses, no new layer. No automatically moving backgrounds, cursors, counters or sounds.
- Use a brief stepped movement, roughly 120–180 ms, 4–12 px travel for props; make it optional under reduced motion. On touch the first tap opens the actual destination. Never hide necessary instructions in hover.
- Desktop and phone use the corresponding classic header composition. Narrow layouts get a shorter scenery strip, with no art behind the name.
- Keep labels live, nav and focus order semantic, hit zones at least 44 CSS px, and prose outside decoration. Verify English and German, 320 px width, keyboard and touch, reduced motion, and browser zoom. Check links in both directions.

### Apply this to deeper pages

Carry the home palette through each inside page: paper, dashed dividers, live pixel titles and one small motif. Work uses grouped lists and the original project case studies. Blog keeps the same articles and readable body type. About includes the established badge wall. The footer keeps the main three destinations and tucks Contact, Certificates, CV and Now into More pages. The classic switch and EN/DE controls preserve the current page. The classic edition remains the search canonical for interiors.

If a new component looks as though it came from a dashboard template, remove the chrome first. A name, a clear link, and one authored detail should do most of the work.

## Public artwork and the lost-page fallback

Jerry's World ships with its original pixel art. Do not copy the optional Super Mario World sprite sheets or the atlas into the release: they are ignored in Git and only supported when running the local development server. Without those assets the public lost-page card links straight back to Jerry's World. The optional five CC0 music recordings are credited in the public music folder; the site defaults to its own synthesized loop.
