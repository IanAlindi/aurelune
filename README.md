# Aurelune

Seven sanctuaries at the quiet edges of the earth, told as a single day: from first light above the Dolomites to the aurora over Lapland. Scrolling moves the clock forward, and the whole page is re-tinted to the hour as you go.

Designed by **Ian Fredrick Alindi**.

Aurelune is a concept. The company and its sanctuaries are fictional, and the photographs, the hero film and the soundtrack were generated for it.

## What is in it

- **The day**: seven full-screen chapters, each opening like a window (05:42 Cielo, 08:10 Kiri, 12:30 Lumen, 17:48 Aurum, 19:05 Espejo, 23:30 Vela, 02:14 Revontuli).
- **Step inside**: a page for each sanctuary with a day itinerary, suites, prices and the best season.
- **The day, right now**: a live map of daylight and twilight computed from the real position of the sun, with the real local time at each sanctuary. It can be dragged 24 hours ahead.
- **One minute of breathing**: a guided session at six breaths a minute.
- **Where will you wake tomorrow?**: four questions, then a sealed envelope reveals a sanctuary.
- **Letters**, a menu with previews, an ambient score (off until you press Sound), and a reservation form that composes a request in the page without sending anything.

## Colour

The palette follows research on colour and emotion. Brightness drives pleasure and saturation drives arousal (Valdez & Mehrabian, 1994; Wilms & Oberfeld, 2018), so the page stays bright and soft. Blue and blue-violet hues are the calmest, and saturated gold is kept for rare reward moments.

## Project layout

```
src/index.src.html   page markup (placeholders for the inlined CSS and JS)
src/styles.css       all styles
src/app.js           the day engine: scroll-driven colour and clock, chapters, sky map, composer, sound
public/assets/       images, film and music served as-is
scripts/make-media.sh  rebuilds every image and video size from the full-resolution masters
build.mjs            builds dist/ (index.html with CSS and JS inlined, plus assets)
vercel.json          Vercel build settings and caching headers
```

## Share image and icons

`public/og.jpg` (1200 × 630) is the preview shown when the link is shared on WhatsApp, iMessage, X, LinkedIn, Facebook or Slack. `public/favicon.svg` and `public/apple-touch-icon.png` are the browser-tab and home-screen icons. The share image and the home-screen icon are designed as HTML in `scripts/og/` and rendered with `bash scripts/make-og.sh`, which needs Edge or Chrome and ffmpeg. The build writes the site's full address into the share tags, using the production domain Vercel provides, so a custom domain is picked up automatically. To force an address, set `SITE_URL`.

## Commands

```
npm run build      # writes dist/
npm run preview    # builds, then serves dist/ locally
```

Vercel runs `npm run build` and serves `dist/`. There are no dependencies to install.

## Performance notes

- Portrait phones and tablets get a 3:4 crop of every photograph cut around its subject at native resolution, so nothing is stretched on high-density screens. Wide screens get 1600 px or 2600 px versions through `srcset`.
- The hero film is an 8-second seamless loop in two cuts (1920 × 1080 for wide screens, 810 × 1080 portrait for phones). It loads after the page has painted, and is skipped on data-saver connections and with reduced motion.
- Chapter windows open with transforms only, so the browser never repaints the photographs while you scroll. Layers are promoted only for the chapter on screen.
- The scroll engine does no work on frames where nothing moved. Film grain and light particles are turned off on touch screens and low-power devices.
- Smooth scrolling (Lenis) applies to mouse wheels only. Touch scrolling stays native.
