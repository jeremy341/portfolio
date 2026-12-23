# Design

## Idea
A plain typographic index set like an editor buffer (Neovim, Tokyo Night). Home opens with the name and one focus line and nothing else in the first screen; the numbered 01 to 05 index of Work, Blog, Certificates, About and Contact follows. The home introduction uses no icons, illustrations, cards or shadows. Project screenshots, charts redrawn from the projects' own logs (`tools/charts.py`), and certificate images sit in one-pixel frames and can be opened full size. The site and its three articles are available in English and German.

## Tokens
- Ground / ink: dark `#1a1b26` / `#c0caf5`; light `#e6e7ed` / `#1a1b26`. The site follows the system preference until the reader changes it with a theme switch.
- Muted text: dark `#8a93bd`, light `#4c5577`. Hairlines: dark `#2f334d`, light `#b4b9cf`. Accent: dark `#7aa2f7`, light `#2552b8`, used for links, focus and the cursor block.
- Type: Geist Mono (variable), weights 400, 600 and 700. Sizes are tokens in `global.css`: meta 14, body 16 (18 from 1400px), lead 18/22, entry names 18/20/24, H2 24/28/30, H1 32/40/44/52/64. The home name sits on one line in 0.6em cells with an editor cursor, sized to the available width. Page headings carry a `# ` mark, and entries are numbered `01  `.
- Shape: no radii, no shadows. A bottom status line (mode, file path, scroll %).

- Spacing: 4, 8, 12, 16, 24, 32, 48, 72, 96 (`--s1` to `--s9`). A new gap is one of these.

## Layout
1920px is the main screen. The header and every page but Home share one frame: 1680px at 1920 with 120px margins, growing to 1760 at 2560. Margins below that are 72 (1400), 40 to 56 (1000), 32 (760) and 16. Twelve columns above 760px; gutters 16, 24 and 32.

Breakpoints are 760, 1000, 1400 and 1800, plus one rule for short screens. Touch is detected by input (`hover: none`), not by width.

- Running text is at most 72 characters wide. Pictures may use the whole width of their column.
- Reading pages (About, CV, certificates, Contact): the way back in columns 1-3, title and text from column 4.
- Project pages: outline in 1-3, text in 4-9, notes in 10-12. The first picture comes straight after the links, with the key facts beside it. Below 1400px the notes move into the text.

## Components
- Entry: name left, status or date right, summary muted below, tech or reading time last. Hover or focus tints the row and turns the name accent.
- Key facts: a small label over each value, from the project's "In numbers" list.
- Limit: a warning like an editor's (`W: ...`) in the search colour, beside the claim it qualifies. Write it in the project file as `{{limit:...}}` on its own line right after the paragraph, in both languages. It may only restate what the text already says.
- Contact row: label, then the address right beside it.
- Hover preview: a 352px card. Its picture is a 704px wide WebP, under 150 KB.

## Motion
One entrance on load: the title and rows rise 10px and fade in, staggered 45ms. Removed under `prefers-reduced-motion`. Small answers to the pointer (the cursor block, the search highlight, underlines) are part of the editor idea and stay under 400ms.
