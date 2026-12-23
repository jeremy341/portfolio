# Jeremy Darko's portfolio

The source for [jeremydarko.me](https://jeremydarko.me/), my personal site for projects, articles, certificates and my CV. It's a static Astro site with English and German pages. I keep the write-ups in Markdown, including what worked, what didn't and what is still in progress.

## Run it locally

Use Node.js 22.23.4 or newer, as specified in [package.json](package.json).

```sh
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173/). The dev server also has a [writing desk](http://localhost:5173/write/) for drafting and exporting Markdown. Drafts stay in the browser until exported, and the route is never included in the production build.

## Edit the site

| What | Where |
| --- | --- |
| Project write-ups | [content/projects/](content/projects/) |
| Blog posts | [content/posts/](content/posts/) |
| German content | [content/de/](content/de/) |
| Pages, layouts and frontend code | [src/](src/) |
| Static images and downloads | [public/](public/) |

For a new article, start with an existing post. Keep the `title`, `description`, `slug` and `publishedAt` front matter; set `draft: true` to keep it out of the published site. Keep the English and German slugs aligned when translating. In project write-ups, keep measured results beside their limitations. The public CV omits my phone number, home address and grades.

## Build and check

- `npm run check` checks Astro templates and types.
- `npm test` builds the site and checks routes, links, Markdown, crawler output and accessibility, plus layout in a real browser (it needs Chrome, or set `CHROMIUM_PATH`).
- `npm run build` writes the static site to `dist/`; `npm run preview` serves that build locally.

The default origin is `https://jeremydarko.me`. Set `PUBLIC_SITE_URL` to change it for a deployment; canonical URLs, sitemap entries and RSS links use that value. The build also generates `llms.txt`, `llms-full.txt` and page share cards. Generated cards in `dist/og/` take precedence over preview images in `public/og/`, and differences are reported as warnings. Search Console verification is optional via `PUBLIC_GOOGLE_SITE_VERIFICATION` or `PUBLIC_BING_SITE_VERIFICATION`.
