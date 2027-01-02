# Losen Solicitors website

A static site: plain HTML, one stylesheet (`site.css`) and one script (`site.js`). There is no build step.

## Run locally

```bash
npx serve .
```

## Deploy

Import the repository into Vercel, or deploy the project root. No environment variables are needed.

## Hero slides

The three slides are in `index.html`. Their pictures are in `hero-assets/`:

| Slide | File |
| --- | --- |
| 1. Lady Justice | `lady-justice-wide.webp` (desktop), `lady-justice-tall.webp` (phones) |
| 2. Firm monogram | `losen-monogram.webp`, cut from the supplied logo |
| 3. Legal film | `legal-film.mp4`, `legal-film-small.mp4` (phones) and `legal-film-poster.webp` |

To use a sharper photograph or film, replace a file and keep its name. Slides last seven seconds (`SLIDE_SECONDS` in `site.js`); the film gets fourteen (`FILM_SECONDS`).

## Client portal

`client-portal.html` is a coming-soon page with a live Lagos clock. Set `data-opens` on `.clock` to an opening time, such as `2027-03-01T09:00:00+01:00`, to show a countdown as well.

## Search and sharing

If the site moves to its own domain, replace `losen-solicitors-site.vercel.app` in the page heads, `sitemap.xml` and `robots.txt`.

## Motion

Animation uses [Motion](https://motion.dev), the plain JavaScript version of Framer Motion, bundled in `vendor/motion.min.js`. To rebuild it, bundle `export { animate, inView, scroll, hover, press, stagger } from 'motion'` as an ES module with esbuild. Visitors who ask for reduced motion get a still site with manual slides.

The gold cracks behind each section are drawn by `cracks.js`. `GROW` and `FADE` set their speed, and `base` in `draw` sets how strong they look.

## Content

- Partners: Ololade Dawodu and Ajadi Omoseni. Add other lawyers only with approved names, portraits and biographies.
- The enquiry form opens a pre-filled Gmail message. The site stores nothing.
