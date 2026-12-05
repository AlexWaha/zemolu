# Zemolu website

The public site for Zemolu, served at https://zemolu.alexwaha.com/. Two static pages, the landing page and `/privacy/` (the privacy policy the Chrome Web Store asks for). React 19 + Vite 8, prerendered to plain HTML at build time, no backend, no analytics.

## Commands

```
npm install
npm run dev        # local dev server
npm run build      # typecheck, client build, SSR build, prerender into dist/
npm run preview    # serve dist/ locally
```

`npm run build` reads the extension version from `../app/public/manifest.json`. Outside the Zemolu repository, set `ZEMOLU_VERSION` instead (for example `ZEMOLU_VERSION=0.9.1 npm run build`).

## What the build produces

`dist/` is a self-contained static site; upload it as is.

| File | Purpose |
|---|---|
| `index.html` | Landing page HTML (prerendered from React) plus the schema.org JSON-LD graph: WebSite, SoftwareApplication, Person, FAQPage |
| `privacy/index.html` | Privacy policy, with WebPage JSON-LD |
| `assets/` | Hashed JS, CSS and self-hosted Open Sans (latin) |
| `robots.txt`, `sitemap.xml` | Crawling |
| `llms.txt` | Plain-text summary for LLM readers |
| `og.jpg` | Social preview, 1200x630 |
| `shots/` | Screenshot carousel, WebP at 1100 and 2200 px wide |

## Where things live

| What | File |
|---|---|
| Page layout | `src/App.tsx` |
| Privacy policy text and its date | `src/Privacy.tsx` |
| Copy for features, privacy, FAQ, carousel captions, and the JSON-LD | `src/content.ts` |
| Outbound links (store, GitHub, Ko-fi, author site) | `src/links.ts` |
| Styles, including the tablet (900 px) and phone (600 px) breakpoints | `src/styles.css` |
| Prerender step | `scripts/prerender.mjs`, `src/entry-server.tsx` |

The FAQ text in `src/content.ts` feeds both the page and the FAQPage JSON-LD, so they cannot drift apart. When the Chrome Web Store listing goes live, put its URL in `links.store`: the hero button switches from "coming soon" to "Add to Chrome" and `downloadUrl` appears in the JSON-LD.

## Screenshots

The carousel images are real screenshots of the extension's dev build filled with made-up sites. Sources are in `design/screenshots/` at the repository root; `public/shots/` holds the WebP copies the site serves.

Deployment: see [DEPLOY.md](DEPLOY.md).
