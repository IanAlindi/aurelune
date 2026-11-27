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

const page = read('src/index.src.html')
  .split('/*@CSS*/').join(read('src/styles.css'))
  .split('/*@JS*/').join(read('src/app.js'));

try { rmSync(out, { recursive: true, force: true }); } catch (e) { /* folder in use, e.g. by a local server: overwrite in place */ }
mkdirSync(out, { recursive: true });
cpSync(join(here, 'public'), out, { recursive: true });
writeFileSync(join(out, 'index.html'), `<!doctype html>\n<html lang="en">\n${page}\n</html>\n`);
writeFileSync(join(out, 'page.html'), page);
console.log(`dist/ built (page ${(page.length / 1024).toFixed(1)} KB)`);
