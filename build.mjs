// Builds the site into dist/:
//   dist/index.html  – the page, with styles and script inlined (one request for the whole experience)
//   dist/page.html   – the same page without a doctype, for publishing as a Claude Artifact
//   dist/assets/…    – copied from public/
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const read = f => readFileSync(join(here, f), 'utf8');
const out = join(here, 'dist');

// Absolute site address for share previews (og:image must be a full URL).
// Vercel provides the production domain at build time, so a custom domain is picked up automatically.
const SITE_URL = (process.env.SITE_URL
  || (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`)
  || 'https://aurelune-gamma.vercel.app').replace(/\/$/, '');

const page = read('src/index.src.html')
  .split('%SITE_URL%').join(SITE_URL)
  .split('/*@CSS*/').join(read('src/styles.css'))
  .split('/*@JS*/').join(read('src/app.js'));

try { rmSync(out, { recursive: true, force: true }); } catch (e) { /* folder in use, e.g. by a local server: overwrite in place */ }
mkdirSync(out, { recursive: true });
cpSync(join(here, 'public'), out, { recursive: true });
writeFileSync(join(out, 'index.html'), `<!doctype html>\n<html lang="en">\n${page}\n</html>\n`);
// The Artifact copy opens inside Claude's side panel, which can keep playing while hidden: start it muted.
writeFileSync(join(out, 'page.html'), page.replace('<script>(function () {', '<script>window.AURELUNE_NO_AUTOPLAY = true;</script>\n<script>(function () {'));
console.log(`dist/ built for ${SITE_URL} (page ${(page.length / 1024).toFixed(1)} KB)`);
