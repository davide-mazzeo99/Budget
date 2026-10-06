# AlphaGenome Guide — static website

Unofficial internal site generated from `AlphaGenome_Guide.md` (the single source of truth).
No backend, no CDN at runtime: Markdown rendering and syntax highlighting happen at build time, so `dist/` has zero third-party runtime dependencies.

## Open locally
Open `dist/index.html` directly in a browser (works from `file://`). Pages: `index.html` (whole guide, anchored sections) and `snippet-builder.html`.

## Rebuild after editing the guide
```bash
cd alphagenome-guide
npm install      # first time only (marked, prismjs, playwright)
npm run build    # rewrites dist/
npm run check    # headless-browser self-check + screenshots in screenshots/
```
Conventions the build relies on: `## N. Title` sections listed in the `## Contents` list; `### 6.x` subsections become collapsible recipe cards; tables in §1 are sortable and in §7 filterable; `>` blockquotes become Tip/Warning/Note callouts; the first table under `### 5.1` becomes the "common pitfall" callout; labelled code blocks under `### 4.2` become tabs. Sections listed in Contents but missing from the guide render as a visible `TODO` stub (and an HTML `TODO` comment).

## Deploy to GitHub Pages
Either: *Settings → Pages → Deploy from a branch →* the branch, folder is `/dist` only if the site is at the repo root. In this repository the site lives in `alphagenome-guide/dist`, so use the GitHub Action `.github/workflows/alphagenome-guide-pages.yml` (*Settings → Pages → Source: GitHub Actions*). It publishes the committed `dist/` without rebuilding.

## Notes
- Never put an API key in the site; the placeholder is `ALPHA_GENOME_API_KEY`.
- The snippet builder's scorer keys (`RECOMMENDED_VARIANT_SCORERS[...]`), `tidy_scores` column names and merged splice score are marked `TODO` in the generated code: guide §6 was not in the supplied file, so verify against https://alphagenomedocs.com.
