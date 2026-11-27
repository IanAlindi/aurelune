(() => {
'use strict';

/* =========================================================
   Aurelune — the day engine
   Scroll is time. Every frame re-tints the page to the hour,
   moves the sun on the dial, and opens each sanctuary's window.
   ========================================================= */

const doc = document.documentElement;
doc.classList.add('js');
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeOut = t => 1 - Math.pow(1 - t, 3);
const easeInOut = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE = matchMedia('(pointer: fine)').matches && matchMedia('(hover: hover)').matches;
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } }
};
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* ---------- Device capabilities: decide how much to do ---------- */
const conn = navigator.connection || {};
const SAVE = !!conn.saveData || /(^|-)2g$/.test(conn.effectiveType || '');
const TOUCH = matchMedia('(pointer: coarse)').matches;
const LITE = SAVE || (navigator.hardwareConcurrency || 4) <= 2 || (navigator.deviceMemory || 4) <= 2;
if (!TOUCH && !LITE && !REDUCE) doc.classList.add('has-grain');

/* ---------- Responsive images ----------
   land: the full landscape at 1600 / 2600 px for wide screens
   port: a 3:4 crop around the subject at native resolution, for portrait phones and tablets
   tall: the portrait photographs at 900 / 1800 px */
const A = 'assets/img/';
const TALL = new Set(['suite', 'tea', 'dinner', 'float', 'cave', 'igloo']);
const pic = (n, kind, sizes) => {
  const k = kind || (TALL.has(n) ? 'tall' : 'land');
  if (k === 'tall') return `src="${A}${n}-1800.webp" srcset="${A}${n}-900.webp 900w, ${A}${n}-1800.webp 1800w" sizes="${sizes}"`;
  if (k === 'port') return `src="${A}${n}-p1152.webp" srcset="${A}${n}-p768.webp 768w, ${A}${n}-p1152.webp 1152w" sizes="${sizes}"`;
  return `src="${A}${n}-2600.webp" srcset="${A}${n}-1600.webp 1600w, ${A}${n}-2600.webp 2600w" sizes="${sizes}"`;
};
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/* ---------- Palettes: one per hour ---------- */
const PAL = {
  dawn:      { bg: '#F2E4DF', fg: '#2B2634', muted: '#7B6F7A', accent: '#C98F78', glow: '#F7D9C4' },
  morning:   { bg: '#E3E8E1', fg: '#243029', muted: '#66736A', accent: '#7F9A7B', glow: '#F1F4EC' },
  late:      { bg: '#EAEAE0', fg: '#27302A', muted: '#6E7468', accent: '#9A8F62', glow: '#F6F3E8' },
  midday:    { bg: '#E0EEEB', fg: '#13313A', muted: '#58767C', accent: '#3F9E9B', glow: '#F3FBF9' },
  afternoon: { bg: '#E7EEE7', fg: '#1D3236', muted: '#5F7672', accent: '#5FA39B', glow: '#F7F9F1' },
  golden:    { bg: '#F1E1C7', fg: '#3A2717', muted: '#8A6C52', accent: '#BF8835', glow: '#FCE6BD' },
  blue:      { bg: '#D7D4E7', fg: '#24223B', muted: '#6A6789', accent: '#6F6BB4', glow: '#EEEBFB' },
  evening:   { bg: '#2A2947', fg: '#EEE8F3', muted: '#A9A3C3', accent: '#C3B5EC', glow: '#3A3864' },
  night:     { bg: '#12132A', fg: '#ECE6D8', muted: '#9893AE', accent: '#D6BE86', glow: '#24264A' },
  aurora:    { bg: '#0A191C', fg: '#E2EFE9', muted: '#87A39C', accent: '#7FD3B5', glow: '#113634' },
  deep:      { bg: '#0E1222', fg: '#E9E5EE', muted: '#8E8CA6', accent: '#9FD8C4', glow: '#1C2140' },
  predawn:   { bg: '#231F37', fg: '#F2E7E6', muted: '#B3A3B4', accent: '#E8AC98', glow: '#3A2E4A' }
};
const hexRGB = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mixRGB = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const rgbCSS = c => `rgb(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])})`;
const luma = c => (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;
const TOKENS = ['bg', 'fg', 'muted', 'accent', 'glow'];
for (const p of Object.values(PAL)) { p.rgb = {}; for (const k of TOKENS) p.rgb[k] = hexRGB(p[k]); }

/* ---------- The seven sanctuaries ---------- */
const S = [
  {
    id: 'cielo', n: 'I', name: 'Cielo', hourLabel: 'First light', time: '05:42', pal: 'dawn',
    region: 'Dolomites, Italy', short: 'Dolomites', lat: 46.5405, lon: 12.1357, alt: '2,240 m', tz: 'Europe/Rome',
    img: 'hero', imgs: ['suite', 'cave'], suitesCount: 9,
    alt_: 'A limestone sanctuary on a Dolomite cliff, its infinity pool above a sea of cloud at dawn',
    intro: 'Nine suites cut into a ledge of pale limestone, 2,240 metres up in the Dolomites. On still mornings the valley fills with cloud and the whole sanctuary seems to float. From nowhere on the property can you see another building.',
    day: [['05:30', 'A soft knock. Herbal tea, and a robe warmed on the stone.'], ['05:42', 'Sunrise from the pool. The cloud sea turns rose, then gold, then white.'], ['11:00', 'The grotto, forty metres into the mountain, lit by a single shaft of sun.'], ['15:30', 'A guide walks you to a ridge that has no name on the map.'], ['21:00', 'Alpine herbs, mountain butter and wine from Alto Adige, by the fire.']],
    suites: [['Cloud Room', 62, 'Cloud sea, facing east', 3400], ['Ledge Suite', 110, 'Pool and peaks, private terrace', 5200], ['The Eyrie', 240, 'Private pool, 270° view', 11800]],
    season: 'Cloud seas form most often on still mornings in autumn and winter, after a clear, cold night. Open from June to March.',
    fit: { best: [10, 11, 12, 1, 2], good: [6, 7, 8, 9, 3], closed: [4, 5] },
    first: 'Sunrise from the pool, while the cloud sea turns rose beneath you.',
    feel: ['stillness', 'wonder', 'renewal'], party: { solo: 1.2, two: 1.5, family: .3, friends: .8 }
  },
  {
    id: 'kiri', n: 'II', name: 'Kiri', hourLabel: 'Morning mist', time: '08:10', pal: 'morning',
    region: 'Kitayama, Kyoto, Japan', short: 'Kyoto', lat: 35.0790, lon: 135.7020, alt: '380 m', tz: 'Asia/Tokyo',
    img: 'kiri', imgs: ['tea'], suitesCount: 11,
    alt_: 'A hinoki-wood pavilion among cedars, a stone hot spring steaming in the mist',
    intro: 'Eleven rooms of hinoki and paper in the cedar hills north of Kyoto, where the forest has been tended in the same way for six centuries. Each room has its own bath, fed by a spring that rises at 41 °C.',
    day: [['06:50', 'Rain on the cedar roof. The bath is already warm.'], ['08:10', 'The mist lifts between the trunks. Breakfast is twelve small dishes, each a single bite.'], ['10:30', 'Tea with a master from Uji, in a room built for four people.'], ['14:00', 'The cedar keepers show you how one tree is pruned over a lifetime.'], ['20:00', 'Kaiseki by lantern light. The only sound is the stream.']],
    suites: [['Cedar Room', 58, 'Forest, private cypress bath', 2600], ['Moss Pavilion', 96, 'Private open-air onsen', 3900], ['Kitayama House', 210, 'Two bedrooms, tea room, garden', 8600]],
    season: 'Mist is thickest in the June rains and on the first cold mornings of November, when the maples turn red. Beautiful in every month.',
    fit: { best: [6, 11], good: [1, 2, 3, 4, 5, 7, 8, 9, 10, 12], closed: [] },
    first: 'The mist lifting between the cedars while you sit in the outdoor bath.',
    feel: ['stillness', 'renewal', 'solitude'], party: { solo: 1.6, two: 1.2, family: .4, friends: .6 }
  },
  {
    id: 'lumen', n: 'III', name: 'Lumen', hourLabel: 'High noon', time: '12:30', pal: 'midday',
    region: 'Laamu Atoll, Maldives', short: 'Maldives', lat: 1.8520, lon: 73.4100, alt: '1 m', tz: 'Indian/Maldives',
    img: 'lumen', imgs: ['float'], suitesCount: 14,
    alt_: 'Overwater pavilions on a curving boardwalk above a turquoise lagoon',
    intro: 'Fourteen pavilions on the inner lagoon of Laamu, in the far south of the Maldives. The boardwalk is the only path. The reef begins at the bottom of your steps, and turtles graze there most mornings.',
    day: [['06:15', 'A swim before breakfast. The water is the temperature of skin.'], ['09:00', 'A marine biologist takes you to the reef wall where the turtles feed.'], ['12:30', 'High noon. The lagoon is so clear the boats seem to float on air.'], ['16:00', 'A hammock strung over the water. No one will wake you.'], ['19:30', 'Dinner on the sandbank, which slips under the sea at high tide.']],
    suites: [['Lagoon Pavilion', 140, 'Over water, plunge pool', 4100], ['Reef House', 220, 'Steps to the reef, two decks', 6400], ['Sandbank Residence', 480, 'Three bedrooms, private beach', 14500]],
    season: 'Driest and calmest from December to April, when the water is at its clearest. From May to November come short warm rains and fewer guests.',
    fit: { best: [12, 1, 2, 3, 4], good: [5, 10, 11], poor: [6, 7, 8, 9] },
    first: 'Stepping from your bed straight into water as clear as air.',
    feel: ['warmth', 'renewal', 'romance'], party: { solo: .6, two: 1.6, family: 1.6, friends: 1.2 }
  },
  {
    id: 'aurum', n: 'IV', name: 'Aurum', hourLabel: 'Golden hour', time: '17:48', pal: 'golden',
    region: 'Sossusvlei, Namibia', short: 'Namib', lat: -24.7275, lon: 15.2958, alt: '580 m', tz: 'Africa/Windhoek',
    img: 'namib', imgs: ['dinner'], suitesCount: 8,
    alt_: 'Canvas pavilions on the crest of an apricot dune at golden hour',
    intro: 'Eight pavilions of canvas and oak on the crest of a dune in the Namib, the oldest desert on earth. Some dunes here rise more than three hundred metres. At night the nearest light is the Milky Way.',
    day: [['05:40', 'Coffee on the crest in the dark, then a slow walk down to Deadvlei.'], ['07:10', 'First sun on the dunes. Their shadows are sharper than anything you have seen.'], ['13:00', 'Lunch in the shade, then sleep through the heat of the day.'], ['17:48', 'Golden hour. The sand turns from apricot to copper as you watch.'], ['18:31', 'A table for two where the dune ends, lit by lanterns.']],
    suites: [['Dune Pavilion', 75, 'Open front, facing west', 2900], ['Crest Suite', 120, 'Plunge pool, sleep-out deck', 4300], ['The Amber House', 260, 'Two pavilions, private guide', 9200]],
    season: 'From May to September the air is clearest and the nights are cool. December to February is very hot by day, and very quiet.',
    fit: { best: [5, 6, 7, 8, 9], good: [3, 4, 10, 11], poor: [12, 1, 2] },
    first: 'Watching the dunes turn from apricot to copper with a glass in your hand.',
    feel: ['warmth', 'romance', 'wonder'], party: { solo: .8, two: 1.7, family: 1.1, friends: 1.4 }
  },
  {
    id: 'espejo', n: 'V', name: 'Espejo', hourLabel: 'Blue hour', time: '19:05', pal: 'blue',
    region: 'Salar de Uyuni, Bolivia', short: 'Uyuni', lat: -20.1338, lon: -67.4891, alt: '3,656 m', tz: 'America/La_Paz',
    img: 'salar', imgs: [], suitesCount: 4,
    alt_: 'A glass pavilion glowing on the mirror of the salt flat at blue hour',
    intro: 'Four glass pavilions on the largest salt flat on earth: more than ten thousand square kilometres of white, at 3,656 metres. After rain the salt becomes a mirror and the horizon disappears.',
    day: [['16:30', 'You arrive across the white by road, three hours from anywhere.'], ['19:05', 'Blue hour. Sky above you and sky below. The horizon is gone.'], ['20:00', 'Quinoa, slow-cooked lamb and wine from the valleys of Tarija.'], ['22:00', 'With almost no light for a hundred kilometres, the stars reflect in the water too.'], ['06:20', 'Sunrise in the mirror. Walk out barefoot; the water is ankle deep.']],
    suites: [['Glass Pavilion', 48, 'Glass on four sides', 5600], ['The Mirror House', 160, 'Two pavilions, private chef', 12400]],
    season: 'The salt becomes a mirror only after rain, usually from January to March. From May to November it is a dry white desert under very clear skies.',
    fit: { best: [1, 2, 3], good: [12, 4], poor: [] },
    first: 'Standing in the mirror at blue hour, unsure which way is up.',
    feel: ['wonder', 'solitude', 'stillness'], party: { solo: 1.5, two: 1.5, family: .2, friends: .4 }
  },
  {
    id: 'vela', n: 'VI', name: 'Vela', hourLabel: 'Deep night', time: '23:30', pal: 'night',
    region: 'Atacama, Chile', short: 'Atacama', lat: -22.9530, lon: -68.1830, alt: '2,450 m', tz: 'America/Santiago',
    img: 'atacama', imgs: [], suitesCount: 10,
    alt_: 'Domed suites under the arch of the Milky Way in the Atacama Desert',
    intro: 'Ten domed suites in the Atacama, one of the driest places on earth and one of the best for seeing the sky. Each dome opens above the bed. No outdoor light here is brighter than a candle.',
    day: [['18:00', 'Sunset over the Valle de la Luna, the rock turning pink and then grey.'], ['21:00', 'A pisco sour on the terrace while the roof above your bed slides open.'], ['23:30', 'Our astronomer turns the telescope to Saturn, then to the Carina Nebula.'], ['02:00', 'The core of the Milky Way stands overhead, so bright it looks like cloud.'], ['07:30', 'Hot springs at Puritama, 3,500 metres up, as the sun warms the valley.']],
    suites: [['Dome Suite', 64, 'Retractable roof over the bed', 2200], ['Observatory Suite', 120, 'Private 14-inch telescope', 3600], ['Casa Vela', 230, 'Three domes around a fire', 7900]],
    season: 'Clear skies on more than three hundred nights a year. We plan arrivals around the new moon, when the sky is darkest. January and February can bring summer storms.',
    fit: { best: [4, 5, 6, 7, 8, 9, 10], good: [3, 11, 12], poor: [1, 2] },
    first: 'Falling asleep under an open roof while the Milky Way rises.',
    feel: ['wonder', 'solitude'], party: { solo: 1.5, two: 1.4, family: .9, friends: 1.1 }
  },
  {
    id: 'revontuli', n: 'VII', name: 'Revontuli', hourLabel: 'The aurora', time: '02:14', pal: 'aurora',
    region: 'Saariselkä, Finnish Lapland', short: 'Lapland', lat: 68.4194, lon: 27.4136, alt: '310 m', tz: 'Europe/Helsinki',
    img: 'aurora', imgs: ['igloo'], suitesCount: 12,
    alt_: 'A glass-roofed lodge among snowy pines under the green aurora',
    intro: 'Twelve glass cabins in the fells of Finnish Lapland, about two hundred kilometres north of the Arctic Circle. In Finnish, revontulet means fox fires: the old story says the aurora is sparks thrown up by an Arctic fox’s tail as it runs across the snow.',
    day: [['13:00', 'The midwinter sun barely rises. A long blue light lasts for hours.'], ['16:00', 'Sauna, then snow, then sauna again.'], ['20:00', 'Reindeer, lingonberries and rye bread by the fire.'], ['02:14', 'A soft chime by your bed: the aurora has begun.'], ['03:00', 'You watch from under the duvet until the fox fires fade.']],
    suites: [['Glass Cabin', 45, 'Glass roof over the bed', 2700], ['Fell Suite', 90, 'Private sauna, glass roof', 4200], ['Fox House', 180, 'Two bedrooms, sauna, hot tub', 8100]],
    season: 'Aurora season runs from late August to early April. In June and July the sun does not set at all, which is its own kind of wonder.',
    fit: { best: [9, 10, 11, 12, 1, 2, 3], good: [8, 4], poor: [5, 6, 7] },
    first: 'Waking at 02:14 to a sky that has started to move.',
    feel: ['wonder', 'romance', 'warmth'], party: { solo: 1, two: 1.7, family: 1.2, friends: 1.2 }
  }
];
const byId = Object.fromEntries(S.map(s => [s.id, s]));
const anchorOf = id => (id === 'cielo' ? 'top' : id);

const LETTERS = [
  {
    id: 'salt', s: 'espejo', no: 12, title: 'The silence of salt', img: 'salar', sign: 'Written at the Mirror House, in February',
    excerpt: 'About twenty minutes after sunset, the salt stops being ground.',
    body: [
      'There is a moment, about twenty minutes after sunset, when the salt stops being ground. The water lying on it is a few centimetres deep and perfectly still, and the sky, which has turned the colour of lavender, simply continues downward. You look for the horizon out of habit. There isn’t one.',
      'Guests often say the same thing on their first evening: that it is the quietest place they have ever been. That is true, but it isn’t only a matter of sound. There is nothing to look at that wants anything from you. No road, no sign, no tree. Just a glass room glowing behind you and a great deal of sky.',
      'Our host, Rosa, grew up in a village at the edge of the salar. She says her grandmother called the rainy season the time when the earth looks up. We have not found a better description.',
      'Bring a warm coat. At 3,656 metres the night is cold, and you will want to stay outside longer than you planned.'
    ]
  },
  {
    id: 'cedar', s: 'kiri', no: 9, title: 'Six hundred years of cedar', img: 'tea', sign: 'Written in the tea room at Kiri, in June',
    excerpt: 'The forest is not a project, one of the keepers told us. It is a conversation.',
    body: [
      'The cedars around Kiri are not wild. They are grown, the way a garden is grown, by families who have looked after the same slopes north of Kyoto for six hundred years. Each spring they climb the trees and prune them by hand, so the trunks grow straight and clean enough to become the pillars of tea houses.',
      'It is slow work. A tree planted this year will be ready for the grandchildren of the person who planted it. When you ask the keepers about this, they tend to shrug. The forest is not a project, one of them told us. It is a conversation.',
      'We built Kiri to join that conversation, not to interrupt it. The rooms are made from cedar and cypress thinned from these same hills. The paths follow the old pruners’ tracks. In June, when the rains come, the mist stays in the trees until mid-morning and the whole valley smells of wet wood and green tea.',
      'If you wake early, walk up to the second terrace. The keepers start at seven, and they don’t mind company.'
    ]
  },
  {
    id: 'fox', s: 'revontuli', no: 14, title: 'A field guide to fox fires', img: 'igloo', sign: 'Written at the Fox House, in January',
    excerpt: 'Be patient. It usually begins as a faint grey-green arc you might mistake for cloud.',
    body: [
      'In Finnish the northern lights are revontulet, fox fires. The story goes that an Arctic fox running across the fells brushes the snow with its tail and sends sparks up into the sky. Scientists will tell you about charged particles from the sun meeting the upper atmosphere a hundred kilometres up. Both explanations are correct, in their way.',
      'Some practical advice. The aurora is most often seen between ten at night and two in the morning, on clear, cold nights. It usually begins as a faint grey-green arc low in the north that you might mistake for cloud. Be patient. When it brightens it can move fast, folding and unfolding like a curtain in a draught.',
      'You do not need to stay awake. Every cabin has a small chime by the bed, connected to the sky camera on the fell. When the lights begin, it rings softly. Most guests sleep with the blinds open and the duvet pulled up, and wake to a sky that is already moving.',
      'Your phone camera will see more colour than your eyes. Look anyway. Then take the picture.'
    ]
  }
];

/* =========================================================
   Smooth scroll
   ========================================================= */
// Lenis loads asynchronously; until it arrives (or if it never does) scrolling is native.
let lenis = null;
function initLenis() {
  if (lenis || REDUCE || typeof window.Lenis !== 'function') return;
  try { lenis = new window.Lenis({ lerp: 0.085, wheelMultiplier: 0.95, smoothWheel: true }); } catch (e) { lenis = null; }
  if (lenis && doc.classList.contains('is-locked')) lenis.stop();
}
initLenis();
if (!lenis) { const tag = document.getElementById('lenis-js'); if (tag) tag.addEventListener('load', initLenis); }
function scrollToY(y, duration) {
  const dist = Math.abs(y - window.scrollY);
  if (lenis) lenis.scrollTo(y, { duration: duration || clamp(dist / 2600, 1.2, 3.4), easing: easeInOut });
  else window.scrollTo({ top: y, behavior: REDUCE ? 'auto' : 'smooth' });
}
function scrollToEl(el, duration) {
  if (!el) return;
  let y = el.getBoundingClientRect().top + window.scrollY;
  if (el.hasAttribute('data-chapter')) y += (el.offsetHeight - window.innerHeight) * 0.55;
  scrollToY(y, duration);
  if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
  setTimeout(() => el.focus({ preventScroll: true }), 50);
}

/* =========================================================
   Build repeated content from data
   ========================================================= */
// Day line (prologue)
$('#dayline').innerHTML = S.map(s => {
  const p = PAL[s.pal];
  return `<li><a class="dayline__item" href="#${anchorOf(s.id)}" style="--s1:${p.bg};--s2:${p.accent}" data-cursor="${esc(s.hourLabel)}">
    <span class="dayline__swatch"></span><span class="dayline__time">${s.time}</span><span class="dayline__name">${s.name}</span><span class="dayline__mood">${s.hourLabel} · ${s.short}</span></a></li>`;
}).join('');
// Footer list
$('#foot-sanctuaries').innerHTML = S.map(s => `<li><span>${s.time}</span><a href="#${anchorOf(s.id)}">${s.name}, ${s.short}</a></li>`).join('');
// Menu
$('#menu-list').innerHTML = S.map((s, i) => `<li><a class="menu__link" href="#${anchorOf(s.id)}" data-id="${s.id}" style="--i:${i}"><span class="menu__time">${s.time}</span><span class="menu__name">${s.name}</span><span class="menu__where">${s.hourLabel}<br>${s.region}</span></a></li>`).join('');
// Menu previews are only shown on wide screens, so they are only fetched there, on first open.
let menuFramesBuilt = false;
function buildMenuFrames() {
  if (menuFramesBuilt || !matchMedia('(min-width: 901px)').matches) return;
  menuFramesBuilt = true;
  $('#menu-frames').innerHTML = S.map((s, i) => `<img ${pic(s.img, 'port', '460px')} alt="" data-id="${s.id}" decoding="async"${i === 0 ? ' class="is-on"' : ''}>`).join('');
}
$('#menu-caption').textContent = `${S[0].lat.toFixed(4)}° · ${S[0].lon.toFixed(4)}°`;
// Letters
$('#letters').innerHTML = LETTERS.map(l => {
  const s = byId[l.s];
  return `<button class="letter" type="button" data-letter="${l.id}" data-cursor="Read">
    <div class="letter__img"><img ${pic(l.img, null, '(max-width: 900px) 92vw, 30vw')} alt="" loading="lazy" decoding="async"></div>
    <span class="letter__meta">Letter No. ${l.no} · From ${s.name}</span>
    <span class="letter__title">${l.title}</span>
    <span class="letter__excerpt">${l.excerpt}</span>
    <span class="letter__more">Read the letter</span></button>`;
}).join('');
// Composer: extra hour + months
(() => {
  const hourChips = $$('input[name="hour"]')[0].closest('.chips');
  hourChips.insertAdjacentHTML('beforeend', '<label class="chip"><input type="radio" name="hour" value="revontuli"><span>The aurora</span></label>');
  const now = new Date();
  const def = (now.getMonth() + 2) % 12;
  $('#c-month').innerHTML = MONTHS.map((m, i) => `<option value="${i + 1}"${i === def ? ' selected' : ''}>${m}</option>`).join('');
  $('#r-sanctuary').innerHTML = S.map(s => `<option value="${s.id}">${s.name} · ${s.region}</option>`).join('');
  const arr = new Date(now.getTime() + 45 * 864e5);
  const iso = d => d.toISOString().slice(0, 10);
  $('#r-arrival').value = iso(arr);
  $('#r-arrival').min = iso(new Date(now.getTime() + 3 * 864e5));
})();
// Prologue words
const words = [];
$$('[data-words]').forEach(p => {
  const parts = p.textContent.trim().split(/\s+/);
  p.innerHTML = parts.map(w => `<span class="w">${esc(w)}</span>`).join(' ');
  words.push({ el: p, spans: $$('.w', p), last: [] });
});

/* =========================================================
   Sections and measurement
   ========================================================= */
const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const hero = $('.hero');
const secs = [];
let prevT = -1, dayOffset = 0;
$$('[data-hour]').forEach(el => {
  let t = toMin(el.dataset.time) + dayOffset;
  if (t < prevT) { dayOffset += 1440; t += 1440; }
  prevT = t;
  secs.push({ el, pal: PAL[el.dataset.hour] || PAL.dawn, t, place: el.dataset.place || '', top: 0, h: 0, chapter: null });
});
const chapters = $$('[data-chapter]').map(el => {
  const c = { el, stage: $('.chapter__stage', el), top: 0, h: 0, open: REDUCE ? 1 : 0, last: '', live: false };
  const s = secs.find(x => x.el === el); if (s) s.chapter = c;
  return c;
});
const parallax = $$('[data-speed]').map(el => ({ el, speed: parseFloat(el.dataset.speed) || 0, top: 0, h: 0 }));
const breatheSec = $('#breathe'); const breatheImg = $('.breathe__bg img');

let vw = innerWidth, vh = innerHeight, sy = window.scrollY, forceFrame = true;
function measure() {
  vw = innerWidth; vh = innerHeight; sy = window.scrollY; forceFrame = true;
  for (const c of chapters) c.last = '';
  for (const s of secs) { const r = s.el.getBoundingClientRect(); s.top = r.top + sy; s.h = r.height; }
  for (const c of chapters) { const r = c.el.getBoundingClientRect(); c.top = r.top + sy; c.h = r.height; }
  for (const p of parallax) { p.el.style.transform = ''; const r = p.el.getBoundingClientRect(); p.top = r.top + sy; p.h = r.height; }
  for (const w of words) { const r = w.el.getBoundingClientRect(); w.top = r.top + sy; w.h = r.height; }
  if (breatheSec) { const r = breatheSec.getBoundingClientRect(); breatheSec._top = r.top + sy; breatheSec._h = r.height; }
  sizeMotes(); sizeSky();
}
let measureQueued = false;
const queueMeasure = () => { if (!measureQueued) { measureQueued = true; requestAnimationFrame(() => { measureQueued = false; measure(); }); } };
addEventListener('resize', queueMeasure);
if ('ResizeObserver' in window) new ResizeObserver(queueMeasure).observe(document.body);
addEventListener('load', queueMeasure);

/* =========================================================
   Pointer
   ========================================================= */
const mouse = { x: vw / 2, y: vh / 2, nx: 0, ny: 0, sx: 0, sy: 0, rx: vw / 2, ry: vh / 2, active: false };
addEventListener('pointermove', e => {
  mouse.x = e.clientX; mouse.y = e.clientY; mouse.active = true; mouse.dirty = true;
  mouse.nx = (e.clientX / vw) * 2 - 1; mouse.ny = (e.clientY / vh) * 2 - 1;
}, { passive: true });

const cursor = $('.cursor'); const cRing = $('.cursor__ring'); const cDot = $('.cursor__dot'); const cLabel = $('.cursor__label');
const useCursor = FINE && !REDUCE;
if (useCursor) doc.classList.add('has-cursor');
if (useCursor) {
  document.addEventListener('pointerover', e => {
    const t = e.target.closest('a, button, label, [data-cursor], input, select, textarea, summary');
    const label = t && t.closest('[data-cursor]') ? t.closest('[data-cursor]').dataset.cursor : '';
    cursor.classList.toggle('is-hover', !!t && !label);
    cursor.classList.toggle('is-label', !!label);
    cLabel.textContent = label || '';
  });
  addEventListener('pointerdown', () => cursor.classList.add('is-down'));
  addEventListener('pointerup', () => cursor.classList.remove('is-down'));
  document.addEventListener('pointerleave', () => { cursor.style.opacity = '0'; });
  document.addEventListener('pointerenter', () => { cursor.style.opacity = '1'; });
}

/* =========================================================
   Nav, clock, colour
   ========================================================= */
const nav = $('#nav');
const clockTime = $('.clock__time'); const clockPlace = $('.clock__place');
const dialBody = $('.dial__body'); const dialSun = $('.dial__sun'); const dialHalo = $('.dial__halo');
const metaTheme = $('meta[name="theme-color"]');
const rootStyle = doc.style;
const lastVar = {};
const setVar = (k, v, el = rootStyle, cache = lastVar) => { if (cache[k] !== v) { el.setProperty(k, v); cache[k] = v; } };
let lastClock = '', lastPlace = '', currentLuma = 0.9, lastTheme = '';
const pad2 = n => String(n).padStart(2, '0');

function sectionAt(Y) {
  for (let i = 0; i < secs.length; i++) { const s = secs[i]; if (Y >= s.top && Y < s.top + s.h) return i; }
  return Y < (secs[0] ? secs[0].top : 0) ? 0 : secs.length - 1;
}
function mediaAt(yView) {
  const i = sectionAt(sy + yView); const s = secs[i]; if (!s) return false;
  if (s.el === hero) return true;
  if (s.chapter) return s.chapter.open > .55;
  return false;
}

function updateDay() {
  const probe = sy + vh * 0.5;
  const i = sectionAt(probe);
  const a = secs[i]; const b = secs[Math.min(i + 1, secs.length - 1)];
  const f = a.h ? clamp((probe - a.top) / a.h) : 0;
  const t = b === a ? 0 : sstep(.52, 1, f);
  const rgb = {};
  for (const k of TOKENS) { rgb[k] = mixRGB(a.pal.rgb[k], b.pal.rgb[k], t); setVar('--' + k, rgbCSS(rgb[k])); }
  currentLuma = luma(rgb.bg);
  const themeHex = rgbCSS(rgb.bg);
  if (themeHex !== lastTheme && metaTheme) { metaTheme.content = themeHex; lastTheme = themeHex; }
  // clock: read at the top of the viewport so the day starts at 05:42 exactly
  const ci = sectionAt(sy + 1); const ca = secs[ci]; const cb = secs[Math.min(ci + 1, secs.length - 1)];
  const cf = ca.h ? clamp((sy + 1 - ca.top) / ca.h) : 0;
  const minutes = cb === ca ? ca.t : lerp(ca.t, cb.t, cf);
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const label = `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`;
  if (label !== lastClock) { clockTime.textContent = label; lastClock = label; placeDial(m); }
  const place = t < .5 ? a.place : b.place;
  if (place !== lastPlace) { clockPlace.textContent = place; lastPlace = place; }
  // nav ink
  const onMedia = mediaAt(36);
  setVar('--nav-ink', onMedia ? '#FBF7F2' : 'var(--fg)');
  setVar('--nav-wash-c', onMedia ? 'rgba(18,14,24,.34)' : 'var(--bg)');
}
function placeDial(m) {
  const h = m / 60;
  const day = h >= 6 && h < 18;
  const tt = day ? (h - 6) / 12 : (((h - 18) + 24) % 24) / 12;
  const th = Math.PI * (1 - tt);
  const x = 36 + 32 * Math.cos(th), y = 34 - 32 * Math.sin(th);
  dialBody.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
  dialSun.setAttribute('fill', day ? 'currentColor' : 'none');
  dialSun.setAttribute('stroke', day ? 'none' : 'currentColor');
  dialSun.setAttribute('stroke-width', day ? '0' : '.9');
  dialHalo.style.display = day ? '' : 'none';
}

/* =========================================================
   Hero: video, parallax and light motes
   ========================================================= */
const heroMedia = $('.hero__media'); const heroContent = $('.hero__content'); const heroVideo = $('.hero__video');
// The film loads after the page has painted, in the cut made for the screen's shape:
// a 3:4 portrait crop for phones and tablets held upright, 1920 px wide for everything else.
// Data-saver connections, reduced motion and very low-power devices keep the still photograph.
const PORTRAIT_MQ = matchMedia('(orientation: portrait) and (max-width: 1100px)');
const VIDEO_OK = !!heroVideo && !REDUCE && !SAVE;
function setVideoSource() {
  if (!VIDEO_OK) return;
  const want = `assets/media/${PORTRAIT_MQ.matches ? 'cielo-portrait' : 'cielo-1920'}.mp4`;
  if (heroVideo.getAttribute('src') === want) return;
  heroVideo.classList.remove('is-playing');
  heroVideo.preload = 'auto';
  heroVideo.setAttribute('src', want);
  if (heroVisible) heroVideo.play().catch(() => {});
}
if (VIDEO_OK) {
  heroVideo.addEventListener('playing', () => heroVideo.classList.add('is-playing'));
  heroVideo.addEventListener('canplay', () => { if (heroVisible) heroVideo.play().catch(() => {}); });
  const begin = () => setTimeout(setVideoSource, 250);
  if (document.readyState === 'complete') begin(); else addEventListener('load', begin, { once: true });
  if (PORTRAIT_MQ.addEventListener) PORTRAIT_MQ.addEventListener('change', setVideoSource); else PORTRAIT_MQ.addListener(setVideoSource);
}
// Light motes: one pre-rendered glow sprite, drawn a few dozen times. Off on low-power devices.
const MOTES_ON = !REDUCE && !LITE;
const motes = $('.hero__motes'); const mctx = motes && MOTES_ON ? motes.getContext('2d') : null;
if (motes && !MOTES_ON) motes.style.display = 'none';
const moteSprite = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,232,214,1)'); g.addColorStop(.22, 'rgba(255,232,214,.5)'); g.addColorStop(1, 'rgba(255,232,214,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return c;
})();
let motesList = []; let mW = 0, mH = 0, mDpr = 1;
function sizeMotes() {
  if (!mctx) return;
  mDpr = Math.min(devicePixelRatio || 1, TOUCH ? 1.5 : 2);
  mW = motes.clientWidth; mH = motes.clientHeight;
  motes.width = Math.round(mW * mDpr); motes.height = Math.round(mH * mDpr);
  const n = Math.round(clamp(mW / (TOUCH ? 24 : 18), 16, TOUCH ? 34 : 80));
  if (motesList.length !== n) {
    motesList = Array.from({ length: n }, () => ({
      x: Math.random(), y: Math.random(), r: Math.random() * 1.6 + .4, s: Math.random() * .00012 + .00004,
      a: Math.random() * .5 + .15, ph: Math.random() * Math.PI * 2, d: Math.random() * .6 + .4
    }));
  }
}
function drawMotes(time) {
  if (!mctx) return;
  mctx.setTransform(mDpr, 0, 0, mDpr, 0, 0);
  mctx.clearRect(0, 0, mW, mH);
  for (const p of motesList) {
    p.y -= p.s * 16 * p.d; if (p.y < -0.05) { p.y = 1.05; p.x = Math.random(); }
    const sway = Math.sin(time * .0004 + p.ph) * .012;
    const x = (p.x + sway + mouse.sx * .01 * p.d) * mW, y = p.y * mH;
    const tw = .55 + .45 * Math.sin(time * .0013 + p.ph * 3);
    const size = p.r * 10;
    mctx.globalAlpha = p.a * tw;
    mctx.drawImage(moteSprite, x - size / 2, y - size / 2, size, size);
  }
  mctx.globalAlpha = 1;
}
let heroVisible = true;
if ('IntersectionObserver' in window) {
  new IntersectionObserver(([e]) => {
    heroVisible = e.isIntersecting;
    if (!VIDEO_OK || !heroVideo.getAttribute('src')) return;
    if (heroVisible) heroVideo.play().catch(() => {}); else heroVideo.pause();
  }).observe(hero);
}

/* =========================================================
   Frame loop
   ========================================================= */
function updateHero() {
  if (sy > vh * 1.2) return;
  const hp = clamp(sy / vh);
  heroMedia.style.transform = `translate3d(${(mouse.sx * -14).toFixed(2)}px, ${(mouse.sy * -10 + hp * vh * .2).toFixed(2)}px, 0) scale(${(1 + hp * .1).toFixed(4)})`;
  heroContent.style.transform = `translate3d(0, ${(-hp * 90).toFixed(1)}px, 0)`;
  heroContent.style.opacity = (1 - hp * 1.25).toFixed(3);
}
function updateChapters() {
  for (const c of chapters) {
    // promote layers only for the chapter on screen (and its neighbour), not all six at once
    const near = !(sy + vh < c.top - vh * .6 || sy > c.top + c.h + vh * .6);
    if (near !== c.live) { c.live = near; c.el.classList.toggle('is-live', near); }
    if (sy + vh < c.top - 40 || sy > c.top + c.h + 40) continue;
    const p = clamp((sy - c.top) / (c.h - vh));
    const narrow = vw < 900;
    const open = REDUCE ? 1 : easeInOut(clamp(p / .42));
    c.open = open;
    const to = REDUCE ? 1 : sstep(.3, .52, p);
    const ho = REDUCE ? 1 : sstep(.2, .44, p);
    const key = `${open.toFixed(4)}|${p.toFixed(4)}`;
    if (key === c.last) continue; c.last = key;
    const s = c.stage.style;
    const fx = 1 - 2 * lerp(narrow ? .05 : .21, 0, open);
    const fy = 1 - 2 * lerp(narrow ? .09 : .13, 0, open);
    const R = lerp(narrow ? 14 : 26, 0, open);
    const is = REDUCE ? 1 : 1.24 - .24 * easeOut(clamp(p * 1.05));
    s.setProperty('--fx', fx.toFixed(4)); s.setProperty('--fy', fy.toFixed(4));
    s.setProperty('--gx', (is / fx).toFixed(4)); s.setProperty('--gy', (is / fy).toFixed(4));
    s.setProperty('--frx', (R / fx).toFixed(2) + 'px'); s.setProperty('--fry', (R / fy).toFixed(2) + 'px');
    s.setProperty('--to', to.toFixed(3));
    s.setProperty('--ty', ((1 - to) * 44).toFixed(1) + 'px');
    s.setProperty('--ho', ho.toFixed(3));
    s.setProperty('--hy', ((1 - ho) * 30 - p * 36).toFixed(1) + 'px');
    s.setProperty('--so', sstep(.12, .45, p).toFixed(3));
  }
}
function updateWords() {
  for (const w of words) {
    if (sy + vh < w.top || sy > w.top + w.h + vh) continue;
    const pr = clamp((sy + vh * .82 - w.top) / (w.h + vh * .3));
    const n = w.spans.length; const lit = pr * (n + 5);
    for (let i = 0; i < n; i++) {
      const o = REDUCE ? 1 : .14 + .86 * clamp(lit - i);
      if (Math.abs((w.last[i] ?? -1) - o) > .01) { w.spans[i].style.opacity = o.toFixed(3); w.last[i] = o; }
    }
  }
}
function updateParallax() {
  if (REDUCE) return;
  for (const p of parallax) {
    if (sy + vh < p.top - 200 || sy > p.top + p.h + 200) continue;
    const d = (p.top + p.h / 2) - (sy + vh / 2);
    p.el.style.transform = `translate3d(0, ${(d * p.speed).toFixed(1)}px, 0)`;
  }
  if (breatheSec && breatheImg && !(sy + vh < breatheSec._top || sy > breatheSec._top + breatheSec._h)) {
    const pr = clamp((sy + vh - breatheSec._top) / (breatheSec._h + vh));
    breatheImg.style.setProperty('--bs', (1.16 - pr * .14).toFixed(4));
  }
}
function updateCursor(scrolled) {
  if (!useCursor) return;
  if (!scrolled && !mouse.dirty && Math.abs(mouse.x - mouse.rx) < .05 && Math.abs(mouse.y - mouse.ry) < .05) return;
  mouse.dirty = false;
  mouse.rx = lerp(mouse.rx, mouse.x, .2); mouse.ry = lerp(mouse.ry, mouse.y, .2);
  cRing.style.transform = `translate3d(${mouse.rx.toFixed(1)}px, ${mouse.ry.toFixed(1)}px, 0)`;
  cDot.style.transform = `translate3d(${mouse.x}px, ${mouse.y}px, 0)`;
  const onMedia = mediaAt(mouse.y);
  const ink = onMedia || currentLuma < .35 ? '#FBF7F2' : 'var(--fg)';
  setVar('--cursor-ink', ink);
  setVar('--cursor-label', onMedia || currentLuma < .35 ? '#221E2A' : 'var(--bg)');
}

let lastTime = 0, lastSy = -1;
function frame(time) {
  const dt = Math.min(64, time - lastTime || 16); lastTime = time;
  sy = window.scrollY;
  // Only recompute the scroll-driven scene when the page actually moved (idle frames cost ~nothing).
  const scrolled = sy !== lastSy || forceFrame; lastSy = sy; forceFrame = false;
  const nsx = lerp(mouse.sx, mouse.nx, .05), nsy = lerp(mouse.sy, mouse.ny, .05);
  const drifting = Math.abs(nsx - mouse.sx) > 1e-4 || Math.abs(nsy - mouse.sy) > 1e-4;
  mouse.sx = nsx; mouse.sy = nsy;
  if (scrolled) { updateDay(); updateChapters(); updateWords(); updateParallax(); }
  if (scrolled || drifting) updateHero();
  updateCursor(scrolled);
  if (heroVisible && sy < vh) drawMotes(time);
  stepStrip(dt);
  stepBreath(time);
  updateSoundTone();
}
function loop(time) { if (lenis) lenis.raf(time); frame(time); requestAnimationFrame(loop); }

/* =========================================================
   Anchors
   ========================================================= */
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const id = a.getAttribute('href').slice(1);
  const target = id ? document.getElementById(id) : null;
  if (!target) return;
  e.preventDefault();
  const dlg = a.closest('dialog');
  const go = () => scrollToEl(target, a.hasAttribute('data-rewind') ? 6.5 : undefined);
  if (dlg) closeDialog(dlg, go); else go();
});

/* =========================================================
   Dialogs
   ========================================================= */
function lock(on) {
  doc.classList.toggle('is-locked', on);
  if (lenis) { if (on) lenis.stop(); else lenis.start(); }
  if (useCursor) doc.classList.toggle('has-cursor', !on);
}
function openDialog(d) {
  if (d.open) return;
  lock(true);
  d.showModal();
  d.scrollTop = 0;
  requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add('is-open')));
}
function closeDialog(d, cb) {
  if (!d.open) { if (cb) cb(); return; }
  d.classList.remove('is-open');
  setTimeout(() => {
    d.close();
    if (!$$('dialog[open]').length) lock(false);
    if (cb) cb();
  }, REDUCE ? 0 : 560);
}
$$('dialog').forEach(d => {
  d.addEventListener('cancel', e => { e.preventDefault(); closeDialog(d); });
  d.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeDialog(d); });
});

// Menu
const menu = $('#menu');
$$('[data-menu-open]').forEach(b => b.addEventListener('click', () => { buildMenuFrames(); openDialog(menu); }));
$$('.menu__link', menu).forEach(a => {
  const show = () => {
    $$('#menu-frames img').forEach(img => img.classList.toggle('is-on', img.dataset.id === a.dataset.id));
    const s = byId[a.dataset.id];
    $('#menu-caption').textContent = `${s.lat.toFixed(4)}° · ${s.lon.toFixed(4)}° · ${s.alt}`;
  };
  a.addEventListener('pointerenter', show); a.addEventListener('focus', show);
});

// Drawer
const drawer = $('#drawer'); const drawerInner = $('#drawer-inner');
const tzFmt = {};
const localTime = (tz, date = new Date()) => {
  try {
    if (!tzFmt[tz]) tzFmt[tz] = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false });
    return tzFmt[tz].format(date);
  } catch (e) { return '--:--'; }
};
const fmtLat = v => `${Math.abs(v).toFixed(4)}° ${v >= 0 ? 'N' : 'S'}`;
const fmtLon = v => `${Math.abs(v).toFixed(4)}° ${v >= 0 ? 'E' : 'W'}`;
const euro = n => '€' + n.toLocaleString('en-GB');
function openSanctuary(id) {
  const s = byId[id]; if (!s) return;
  const p = PAL[s.pal];
  drawer.style.setProperty('--d-bg', p.bg); drawer.style.setProperty('--d-fg', p.fg); drawer.style.setProperty('--d-accent', p.accent);
  drawer.style.colorScheme = luma(p.rgb.bg) < .4 ? 'dark' : 'light';
  const gallery = s.imgs.length ? `<div class="drawer__gallery">${s.imgs.map(n => `<img ${pic(n, null, '(max-width: 900px) 92vw, 46vw')} alt="" loading="lazy" decoding="async">`).join('')}</div>` : '';
  drawerInner.innerHTML = `
    <div class="drawer__media"><img ${pic(s.img, 'port', '(max-width: 900px) 100vw, 50vw')} alt="${esc(s.alt_)}"><div class="drawer__hourmark"><b>${s.time}</b><span>${s.hourLabel}</span></div></div>
    <div class="drawer__body">
      <div><p class="drawer__place">${s.n} · ${s.region}</p><h2 class="drawer__title" id="drawer-title">${s.name}</h2></div>
      <p class="drawer__intro">${s.intro}</p>
      <dl class="facts">
        <div><dt>Position</dt><dd>${fmtLat(s.lat)} · ${fmtLon(s.lon)}</dd></div>
        <div><dt>Altitude</dt><dd>${s.alt}</dd></div>
        <div><dt>Suites</dt><dd>${s.suitesCount}</dd></div>
        <div><dt>There now</dt><dd>${localTime(s.tz)}</dd></div>
      </dl>
      ${gallery}
      <section><h3>A day at ${s.name}</h3><ol class="timeline">${s.day.map(([t, d]) => `<li><time>${t}</time><span>${d}</span></li>`).join('')}</ol></section>
      <section><h3>Suites</h3><div class="suites-wrap"><table class="suites"><thead><tr><th scope="col">Suite</th><th scope="col">Size</th><th scope="col">Outlook</th><th scope="col">From, per night</th></tr></thead><tbody>
        ${s.suites.map(([n, m, v, pr]) => `<tr><td>${n}</td><td class="num">${m} m²</td><td>${v}</td><td class="num">${euro(pr)}</td></tr>`).join('')}
      </tbody></table></div></section>
      <p class="drawer__season"><b>When to come</b>${s.season}</p>
      <div class="drawer__cta">
        <button class="btn btn--solid" type="button" data-reserve="${s.id}">Reserve ${s.name}</button>
        <button class="btn btn--pill" type="button" data-goto="${s.id}">See it in the day</button>
      </div>
    </div>`;
  openDialog(drawer);
}
document.addEventListener('click', e => {
  const o = e.target.closest('[data-open]');
  if (o) { openSanctuary(o.dataset.open); return; }
  const r = e.target.closest('[data-reserve]');
  if (r) { closeDialog(drawer, () => { prefillReserve({ id: r.dataset.reserve }); scrollToEl($('#reserve')); }); return; }
  const g = e.target.closest('[data-goto]');
  if (g) { closeDialog(drawer, () => scrollToEl(document.getElementById(anchorOf(g.dataset.goto)))); return; }
  const l = e.target.closest('[data-letter]');
  if (l) openLetter(l.dataset.letter);
});

// Reader
const reader = $('#reader');
function openLetter(id) {
  const l = LETTERS.find(x => x.id === id); if (!l) return;
  const s = byId[l.s];
  $('#reader-inner').innerHTML = `
    <img ${pic(l.img, null, '(max-width: 680px) 100vw, 640px')} alt="">
    <p class="reader__meta">Letter No. ${l.no} · From ${s.name}, ${s.region}</p>
    <h2 id="reader-title">${l.title}</h2>
    ${l.body.map((p, i) => `<p${i === 0 ? ' class="first"' : ''}>${p}</p>`).join('')}
    <p class="reader__sign">${l.sign}</p>
    <div><button class="btn btn--pill" type="button" data-open="${s.id}">Step inside ${s.name}</button></div>`;
  openDialog(reader);
}
reader.addEventListener('click', e => { const o = e.target.closest('[data-open]'); if (o) { e.stopPropagation(); closeDialog(reader, () => openSanctuary(o.dataset.open)); } });

/* =========================================================
   Moments strip: drag with inertia, keys
   ========================================================= */
const strip = $('#strip');
const drag = { on: false, x: 0, left: 0, v: 0, lastX: 0, moved: 0 };
if (strip) {
  strip.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse') return;
    drag.on = true; drag.x = e.clientX; drag.lastX = e.clientX; drag.left = strip.scrollLeft; drag.v = 0; drag.moved = 0;
    strip.classList.add('is-dragging'); strip.setPointerCapture(e.pointerId);
  });
  strip.addEventListener('pointermove', e => {
    if (!drag.on) return;
    const dx = e.clientX - drag.x; drag.moved = Math.max(drag.moved, Math.abs(dx));
    strip.scrollLeft = drag.left - dx; drag.v = e.clientX - drag.lastX; drag.lastX = e.clientX;
  });
  const end = () => { drag.on = false; strip.classList.remove('is-dragging'); };
  strip.addEventListener('pointerup', end); strip.addEventListener('pointercancel', end);
  strip.addEventListener('keydown', e => {
    const card = strip.querySelector('.mcard'); const step = card ? card.offsetWidth + 24 : 300;
    if (e.key === 'ArrowRight') { e.preventDefault(); strip.scrollBy({ left: step, behavior: REDUCE ? 'auto' : 'smooth' }); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); strip.scrollBy({ left: -step, behavior: REDUCE ? 'auto' : 'smooth' }); }
  });
}
function stepStrip() {
  if (!strip || drag.on || Math.abs(drag.v) < .2) return;
  strip.scrollLeft -= drag.v * 1.6; drag.v *= .93;
}

/* =========================================================
   Breathe: one guided minute
   ========================================================= */
const bBtn = $('#breathe-start'); const bStatus = $('#breathe-status'); const orb = $('#orb');
const orbCore = $('.orb__core'); const orbWord = $('#orb-word'); const orbProg = $('#orb-progress');
const RING = 2 * Math.PI * 97;
if (orbProg) { orbProg.style.strokeDasharray = RING.toFixed(1); orbProg.style.strokeDashoffset = RING.toFixed(1); }
const breath = { on: false, start: 0, lastWord: '', lastStatus: '' };
function setStatus(t) { if (t !== breath.lastStatus) { bStatus.textContent = t; breath.lastStatus = t; } }
if (bBtn) bBtn.addEventListener('click', () => {
  if (breath.on) { breath.on = false; orb.classList.remove('is-guided'); orbWord.textContent = 'breathe'; bBtn.textContent = 'Breathe with us'; setStatus('Paused. Begin again whenever you like.'); orbProg.style.strokeDashoffset = RING.toFixed(1); return; }
  breath.on = true; breath.start = performance.now(); orb.classList.add('is-guided'); bBtn.textContent = 'Stop';
});
function stepBreath(now) {
  if (!breath.on) return;
  const t = (now - breath.start) / 1000;
  if (t >= 60) {
    breath.on = false; orb.classList.remove('is-guided'); orbWord.textContent = 'here';
    bBtn.textContent = 'Once more'; setStatus('That was one minute. You are here now.');
    orbProg.style.strokeDashoffset = '0'; shimmer(orb, 70); breathGain(0); return;
  }
  const c = t % 10; const inhale = c < 4;
  const k = inhale ? easeInOut(c / 4) : 1 - easeInOut((c - 4) / 6);
  orbCore.style.setProperty('--orb', (REDUCE ? .8 : .58 + .42 * k).toFixed(3));
  const w = inhale ? 'in' : 'out';
  if (w !== breath.lastWord) { orbWord.textContent = w; breath.lastWord = w; }
  setStatus(`Breath ${Math.min(6, Math.floor(t / 10) + 1)} of 6`);
  orbProg.style.strokeDashoffset = (RING * (1 - t / 60)).toFixed(1);
  breathGain(k);
}

/* Gold dust: a small reward */
function shimmer(container, count = 60) {
  if (REDUCE || !container) return;
  const cv = document.createElement('canvas'); cv.className = 'shimmer';
  const fixed = container.tagName === 'DIALOG';
  if (!fixed) { cv.style.position = 'absolute'; cv.style.inset = '-20%'; cv.style.width = '140%'; cv.style.height = '140%'; }
  container.appendChild(cv);
  const r = cv.getBoundingClientRect(); const dpr = Math.min(devicePixelRatio || 1, 2);
  cv.width = r.width * dpr; cv.height = r.height * dpr;
  const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
  const cx = r.width / 2, cy = r.height / 2;
  const ps = Array.from({ length: count }, () => {
    const a = Math.random() * Math.PI * 2, sp = Math.random() * 2.2 + .6;
    return { x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - .6, r: Math.random() * 1.8 + .6, life: 1, d: Math.random() * .008 + .006 };
  });
  (function tick() {
    ctx.clearRect(0, 0, r.width, r.height);
    let alive = 0;
    for (const p of ps) {
      if (p.life <= 0) continue; alive++;
      p.x += p.vx; p.y += p.vy; p.vx *= .985; p.vy = p.vy * .985 - .012; p.life -= p.d;
      ctx.fillStyle = `rgba(236, 200, 140, ${Math.max(0, p.life).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    if (alive) requestAnimationFrame(tick); else cv.remove();
  })();
}

/* =========================================================
   Sound: the ambient score starts by itself, darkens as the night
   deepens, and is muted or played from the live visualiser in the
   bottom-right corner. Browsers only allow sound after the visitor's
   first tap, click or key press, so when autoplay is refused the
   score fades in on that first interaction. Muting is remembered.
   ========================================================= */
const audio = $('#ambience'); const sBtn = $('#sound-toggle');
const visBars = $$('.vis__bars i', sBtn);
const snd = {
  // Embedded previews (the Claude Artifact copy) set AURELUNE_NO_AUTOPLAY so they start muted.
  on: false, want: store.get('aurelune-sound') !== 'off' && !SAVE && window.AURELUNE_NO_AUTOPLAY !== true,
  ctx: null, gain: null, filter: null, analyser: null, data: null, base: .7, lastF: 0, levels: visBars.map(() => .14)
};
function setVis(state) { // 'on' | 'waiting' | 'off'
  sBtn.classList.toggle('is-on', state === 'on');
  sBtn.classList.toggle('is-waiting', state === 'waiting');
  sBtn.classList.toggle('is-off', state === 'off');
  const audible = state !== 'off';
  sBtn.setAttribute('aria-pressed', String(audible));
  sBtn.setAttribute('aria-label', audible ? 'Music is on. Mute it' : 'Music is muted. Play it');
  sBtn.title = audible ? 'Mute music' : 'Play music';
  if (state !== 'on') visBars.forEach(b => b.style.removeProperty('--h'));
}
function buildGraph() {
  if (snd.ctx) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    snd.ctx = new AC();
    const src = snd.ctx.createMediaElementSource(audio);
    snd.filter = snd.ctx.createBiquadFilter(); snd.filter.type = 'lowpass'; snd.filter.frequency.value = 16000; snd.filter.Q.value = .5;
    snd.gain = snd.ctx.createGain(); snd.gain.gain.value = 0;
    snd.analyser = snd.ctx.createAnalyser(); snd.analyser.fftSize = 128; snd.analyser.smoothingTimeConstant = .8;
    snd.data = new Uint8Array(snd.analyser.frequencyBinCount);
    src.connect(snd.filter).connect(snd.gain).connect(snd.analyser).connect(snd.ctx.destination);
  } catch (e) { snd.ctx = null; }
}
const waitMs = ms => new Promise(r => setTimeout(r, ms));
async function soundOn() {
  if (snd.on) return true;
  audio.preload = 'auto';
  buildGraph();
  if (snd.ctx && snd.ctx.state !== 'running') { try { await Promise.race([snd.ctx.resume(), waitMs(500)]); } catch (e) { /* not allowed yet */ } }
  if (snd.ctx && snd.ctx.state !== 'running') return false;
  try { await audio.play(); } catch (e) { return false; }
  snd.on = true;
  if (snd.gain) { const t = snd.ctx.currentTime; snd.gain.gain.cancelScheduledValues(t); snd.gain.gain.setValueAtTime(snd.gain.gain.value, t); snd.gain.gain.linearRampToValueAtTime(snd.base, t + 4); }
  else audio.volume = .7;
  setVis('on');
  return true;
}
function soundOff() {
  snd.on = false;
  if (snd.gain) { const t = snd.ctx.currentTime; snd.gain.gain.cancelScheduledValues(t); snd.gain.gain.setValueAtTime(snd.gain.gain.value, t); snd.gain.gain.linearRampToValueAtTime(0, t + 1.2); setTimeout(() => { if (!snd.on) audio.pause(); }, 1300); }
  else audio.pause();
  setVis('off');
}
// If the browser refused to autoplay, the first tap, click or key press anywhere starts the score.
const GESTURES = ['pointerdown', 'keydown', 'touchend'];
function armGestures() { GESTURES.forEach(g => addEventListener(g, onFirstGesture, { capture: true, passive: true })); }
function onFirstGesture(e) {
  if (e.type === 'keydown' && (e.key === 'Escape' || e.key === 'Tab')) return;
  if (e.target && e.target.closest && e.target.closest('#sound-toggle')) return; // the visualiser handles itself
  GESTURES.forEach(g => removeEventListener(g, onFirstGesture, true));
  if (snd.want && !snd.on) soundOn().then(ok => { if (!ok && snd.want) armGestures(); });
}
sBtn.addEventListener('click', () => {
  if (snd.want) { snd.want = false; store.set('aurelune-sound', 'off'); soundOff(); }
  else { snd.want = true; store.set('aurelune-sound', 'on'); soundOn().then(ok => { if (!ok) { setVis('waiting'); armGestures(); } }); }
});
if (snd.want) { setVis('waiting'); soundOn().then(ok => { if (!ok) armGestures(); }); }
else setVis('off');
// Quiet while the tab is in the background, back when it returns.
document.addEventListener('visibilitychange', () => {
  if (!snd.on) return;
  if (document.hidden) audio.pause(); else audio.play().catch(() => {});
});
function updateSoundTone() {
  if (!snd.on || !snd.filter) return;
  const f = Math.round(900 + Math.pow(currentLuma, 1.6) * 17000);
  if (Math.abs(f - snd.lastF) > 120) { snd.filter.frequency.setTargetAtTime(f, snd.ctx.currentTime, .8); snd.lastF = f; }
  // the visualiser is driven by the music itself
  if (!snd.analyser || REDUCE) return;
  snd.analyser.getByteFrequencyData(snd.data);
  const n = visBars.length; const t = performance.now() / 1000;
  for (let pos = 0; pos < n; pos++) {
    const band = VIS_ORDER[pos] ?? pos; // the deepest band sits in the middle, higher ones toward the edges
    const a = Math.floor(Math.pow(band / n, 1.3) * 24) + 1, b = Math.floor(Math.pow((band + 1) / n, 1.3) * 24) + 2;
    let sum = 0; for (let k = a; k < b; k++) sum += snd.data[k];
    const v = (sum / (b - a) / 255) * (1.2 + band * .9);
    const sway = .05 * Math.sin(t * 2.1 + pos * 1.7); // keeps quiet passages gently alive
    snd.levels[pos] = lerp(snd.levels[pos], clamp(.16 + v * .9 + sway, .14, 1), .28);
    visBars[pos].style.setProperty('--h', snd.levels[pos].toFixed(3));
  }
}
const VIS_ORDER = [3, 1, 0, 2, 4];
function breathGain(k) {
  if (!snd.on || !snd.gain) return;
  snd.gain.gain.setTargetAtTime(snd.base * (.78 + .32 * k), snd.ctx.currentTime, .3);
}

/* =========================================================
   Live sky: where the light is, right now
   ========================================================= */
const RAD = Math.PI / 180;
function sunCoords(date) {
  const d = date.getTime() / 864e5 - 10957.5;
  const g = RAD * (((357.529 + 0.98560028 * d) % 360) + 360);
  const q = ((280.459 + 0.98564736 * d) % 360 + 360) % 360;
  const L = RAD * (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g));
  const e = RAD * (23.439 - 0.00000036 * d);
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
  const dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = (((18.697374558 + 24.06570982441908 * d) % 24) + 24) % 24;
  return { ra, dec, gmst, sinDec: Math.sin(dec), cosDec: Math.cos(dec) };
}
function elevation(sc, lat, lon) {
  const H = (sc.gmst * 15 + lon) * RAD - sc.ra;
  const phi = lat * RAD;
  return Math.asin(Math.sin(phi) * sc.sinDec + Math.cos(phi) * sc.cosDec * Math.cos(H)) / RAD;
}
const SKY_STOPS = [[-90, '#1D1F40'], [-18, '#23254A'], [-12, '#2E3060'], [-6, '#4D4A86'], [-4, '#8C88C6'], [-.5, '#D6A3A1'], [2.5, '#E7B76E'], [7, '#EAD3A8'], [20, '#EDE2CC'], [90, '#F2E9D9']].map(([e, h]) => [e, hexRGB(h)]);
function skyColor(el) {
  for (let i = 1; i < SKY_STOPS.length; i++) {
    if (el <= SKY_STOPS[i][0]) { const [e0, c0] = SKY_STOPS[i - 1], [e1, c1] = SKY_STOPS[i]; return mixRGB(c0, c1, (el - e0) / (e1 - e0)); }
  }
  return SKY_STOPS[SKY_STOPS.length - 1][1];
}
function phaseOf(el) {
  if (el >= 6) return { label: 'Daylight', c: '#EFE5D3' };
  if (el >= -4) return { label: 'Golden hour', c: '#E7B76E' };
  if (el >= -6) return { label: 'Blue hour', c: '#8C88C6' };
  if (el >= -12) return { label: 'Twilight', c: '#6A67A8' };
  if (el >= -18) return { label: 'Last light', c: '#4A4880' };
  return { label: 'Full night', c: '#9C9AC8' };
}
const skyCv = $('#sky-canvas'); const skyCtx = skyCv ? skyCv.getContext('2d') : null;
const GW = 288, GH = 120;
const off = document.createElement('canvas'); off.width = GW; off.height = GH;
const offCtx = off.getContext('2d'); const offImg = offCtx.createImageData(GW, GH);
const stars = Array.from({ length: 520 }, () => [Math.random(), Math.random(), Math.random() * .9 + .25, Math.random()]);
let skyW = 0, skyH = 0, skyDpr = 1, skyOffset = 0;
const LABEL = { espejo: 'left-up', vela: 'left-down', revontuli: 'right', cielo: 'right', kiri: 'right', lumen: 'right', aurum: 'right' };
function sizeSky() {
  if (!skyCv) return;
  skyDpr = Math.min(devicePixelRatio || 1, 2);
  skyW = skyCv.clientWidth; skyH = skyW / 2.4;
  skyCv.width = Math.round(skyW * skyDpr); skyCv.height = Math.round(skyH * skyDpr);
  drawSky();
}
const project = (lat, lon) => [((lon + 180) / 360) * skyW, ((75 - lat) / 150) * skyH];
function skyDate() { return new Date(Date.now() + skyOffset * 60000); }
function drawSky() {
  if (!skyCtx || !skyW) return;
  const date = skyDate(); const sc = sunCoords(date);
  const data = offImg.data;
  for (let y = 0; y < GH; y++) {
    const lat = 75 - ((y + .5) / GH) * 150;
    for (let x = 0; x < GW; x++) {
      const lon = -180 + ((x + .5) / GW) * 360;
      const c = skyColor(elevation(sc, lat, lon));
      const i = (y * GW + x) * 4; data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2]; data[i + 3] = 255;
    }
  }
  offCtx.putImageData(offImg, 0, 0);
  const ctx = skyCtx;
  ctx.setTransform(skyDpr, 0, 0, skyDpr, 0, 0);
  ctx.fillStyle = '#0D0E20'; ctx.fillRect(0, 0, skyW, skyH);
  // a soft wash of the light underneath…
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.globalAlpha = .3; ctx.drawImage(off, 0, 0, skyW, skyH); ctx.globalAlpha = 1;
  // …and the light itself as a field of points, each one a place on earth
  const sp = clamp(skyW / 150, 5, 9);
  for (let y = sp / 2; y < skyH; y += sp) {
    const lat = 75 - (y / skyH) * 150;
    for (let x = sp / 2; x < skyW; x += sp) {
      const lon = -180 + (x / skyW) * 360;
      const c = skyColor(elevation(sc, lat, lon));
      const r = sp * .5 * (.3 + .52 * luma(c));
      ctx.fillStyle = rgbCSS(c);
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
  }
  // stars in the dark
  for (const [u, v, r, tw] of stars) {
    const lat = 75 - v * 150, lon = -180 + u * 360;
    const el = elevation(sc, lat, lon);
    if (el > -10) continue;
    ctx.fillStyle = `rgba(255,250,240,${(clamp((-el - 10) / 12) * (.25 + tw * .45)).toFixed(3)})`;
    ctx.beginPath(); ctx.arc(u * skyW, v * skyH, r * (skyW / 1600 + .3), 0, Math.PI * 2); ctx.fill();
  }
  // equator, barely there
  const [, eqY] = project(0, 0);
  ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.lineWidth = 1; ctx.setLineDash([2, 5]);
  ctx.beginPath(); ctx.moveTo(0, eqY); ctx.lineTo(skyW, eqY); ctx.stroke(); ctx.setLineDash([]);
  // sun
  let sLon = (sc.ra / RAD - sc.gmst * 15) % 360; if (sLon > 180) sLon -= 360; if (sLon < -180) sLon += 360;
  const [sx, sY] = project(sc.dec / RAD, sLon);
  const sr = Math.max(28, skyW * .045);
  const g = ctx.createRadialGradient(sx, sY, 0, sx, sY, sr);
  g.addColorStop(0, 'rgba(255,246,226,.95)'); g.addColorStop(.18, 'rgba(255,232,190,.6)'); g.addColorStop(1, 'rgba(255,220,170,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sY, sr, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#FFF8EC'; ctx.beginPath(); ctx.arc(sx, sY, Math.max(3, skyW * .0045), 0, Math.PI * 2); ctx.fill();
  // sanctuaries
  const fs = clamp(skyW / 70, 10, 15);
  for (const s of S) {
    const [x, y] = project(s.lat, s.lon);
    const el = elevation(sc, s.lat, s.lon); const ph = phaseOf(el);
    const dark = el < -2;
    ctx.strokeStyle = dark ? 'rgba(255,250,240,.75)' : 'rgba(40,30,40,.6)';
    ctx.fillStyle = ph.c;
    ctx.beginPath(); ctx.arc(x, y, fs * .42, 0, Math.PI * 2); ctx.fill(); ctx.lineWidth = 1; ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, fs * .95, 0, Math.PI * 2); ctx.strokeStyle = dark ? 'rgba(255,250,240,.28)' : 'rgba(40,30,40,.25)'; ctx.stroke();
    const side = LABEL[s.id] || 'right';
    let lx = x + fs * 1.4, ly = y + fs * .35; ctx.textAlign = 'left';
    if (side === 'left-up') { lx = x - fs * 1.4; ly = y - fs * .9; ctx.textAlign = 'right'; }
    if (side === 'left-down') { lx = x - fs * 1.4; ly = y + fs * 1.5; ctx.textAlign = 'right'; }
    if (lx > skyW - 90 && ctx.textAlign === 'left') { lx = x - fs * 1.4; ctx.textAlign = 'right'; }
    ctx.lineJoin = 'round';
    ctx.strokeStyle = dark ? 'rgba(13,14,32,.85)' : 'rgba(242,233,217,.92)';
    ctx.font = `400 ${fs * 1.3}px Cormorant, Georgia, serif`;
    ctx.lineWidth = 4; ctx.strokeText(s.name, lx, ly);
    ctx.fillStyle = dark ? 'rgba(255,250,240,.97)' : 'rgba(34,26,36,.95)';
    ctx.fillText(s.name, lx, ly);
    ctx.font = `400 ${fs * .74}px "DM Mono", ui-monospace, monospace`;
    ctx.lineWidth = 3; ctx.strokeText(localTime(s.tz, date), lx, ly + fs * .98);
    ctx.fillStyle = dark ? 'rgba(255,250,240,.75)' : 'rgba(34,26,36,.75)';
    ctx.fillText(localTime(s.tz, date), lx, ly + fs * .98);
  }
  updateSkyText(date, sc);
}
const fmtDur = m => { const h = Math.floor(m / 60), mm = Math.round(m % 60); return h ? `${h} h ${pad2(mm)} m` : `${mm} min`; };
const listNames = arr => (arr.length < 2 ? arr[0] : `${arr.slice(0, -1).join(', ')} and ${arr[arr.length - 1]}`);
let lastSkyKey = '';
function updateSkyText(date, sc) {
  const els = S.map(s => elevation(sc, s.lat, s.lon));
  const golden = S.filter((s, i) => els[i] >= -4 && els[i] < 6).map(s => `<em>${s.name}</em>`);
  const lead = skyOffset ? 'At that moment' : 'Right now';
  let html;
  if (golden.length) html = `${lead} it is golden hour at ${listNames(golden)}.`;
  else {
    let found = null;
    for (let k = 1; k <= 288 && !found; k++) {
      const d2 = new Date(date.getTime() + k * 5 * 60000); const sc2 = sunCoords(d2);
      for (const s of S) { const e = elevation(sc2, s.lat, s.lon); if (e >= -4 && e < 6) { found = { s, m: k * 5 }; break; } }
    }
    html = found ? `The next golden hour begins at <em>${found.s.name}</em> in ${fmtDur(found.m)}.` : 'The light is turning everywhere at once.';
  }
  const night = S.filter((s, i) => els[i] < -18).map(s => s.name);
  if (night.length) html += ` It is full night at ${listNames(night)}.`;
  const key = html + '|' + S.map(s => localTime(s.tz, date)).join(',');
  if (key === lastSkyKey) return; lastSkyKey = key;
  $('#sky-headline').innerHTML = html;
  $('#sky-list').innerHTML = S.map((s, i) => {
    const ph = phaseOf(els[i]); const e = Math.round(els[i]);
    return `<li class="sky__row"><b>${s.name}</b><span class="sky__local">${localTime(s.tz, date)}</span><span class="sky__phase"><i style="--c:${ph.c}"></i>${ph.label}</span><span class="sky__alt">Sun ${e >= 0 ? '+' : '−'}${Math.abs(e)}°</span></li>`;
  }).join('');
}
const skyRange = $('#sky-offset'); const skyWhen = $('#sky-when');
const utcFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', hour: '2-digit', minute: '2-digit', hour12: false, weekday: 'short' });
function setSkyOffset(v) {
  skyOffset = v; skyRange.value = v;
  skyWhen.textContent = v ? `+${fmtDur(v)} · ${utcFmt.format(skyDate())} UTC` : 'Now';
  drawSky();
}
skyRange.addEventListener('input', () => setSkyOffset(+skyRange.value));
$('#sky-now').addEventListener('click', () => setSkyOffset(0));
setInterval(() => { if (!document.hidden) drawSky(); }, 30000);

/* =========================================================
   Composer: draw a sanctuary
   ========================================================= */
const composer = $('#composer');
const feelOrder = [];
$$('input[name="feel"]').forEach(cb => { if (cb.checked) feelOrder.push(cb); });
$$('input[name="feel"]').forEach(cb => cb.addEventListener('change', () => {
  const i = feelOrder.indexOf(cb); if (i > -1) feelOrder.splice(i, 1);
  if (cb.checked) { feelOrder.push(cb); while (feelOrder.length > 2) { const old = feelOrder.shift(); old.checked = false; } }
}));
const nightsIn = $('#c-nights'); const nightsOut = $('#c-nights-out');
nightsIn.addEventListener('input', () => { nightsOut.textContent = nightsIn.value; });
const reveal = $('#reveal'); const envelope = $('#envelope'); const revealStage = $('.reveal__stage'); const revealCard = $('#reveal-card');
let lastDraw = null; let drawTimers = [];
const FEEL_WORD = { stillness: 'stillness', wonder: 'wonder', warmth: 'warmth', solitude: 'solitude', romance: 'romance', renewal: 'renewal' };
const PARTY_WORD = { solo: 'for you alone', two: 'for the two of you', family: 'for the whole family', friends: 'for a few close friends' };
const PARTY_GUESTS = { solo: 1, two: 2, family: 4, friends: 4 };
function readAnswers() {
  const fd = new FormData(composer);
  return { feel: fd.getAll('feel'), hour: fd.get('hour'), party: fd.get('party') || 'two', month: +fd.get('month'), nights: +fd.get('nights') };
}
function fitOf(s, month) {
  if (s.fit.closed && s.fit.closed.includes(month)) return 'closed';
  if (s.fit.best.includes(month)) return 'best';
  if (s.fit.good.includes(month)) return 'good';
  if (s.fit.poor && s.fit.poor.includes(month)) return 'poor';
  return 'good';
}
function choose(ans, exclude) {
  let best = null;
  for (const s of S) {
    if (s.id === exclude) continue;
    let sc = 0;
    for (const f of ans.feel) if (s.feel.includes(f)) sc += 2;
    if (ans.hour === s.id) sc += 3.2;
    sc += (s.party[ans.party] || 1);
    const fit = fitOf(s, ans.month);
    sc += { best: 1.5, good: .5, poor: -1.6, closed: -6 }[fit];
    sc += Math.random() * 1.5; // the sky is allowed to surprise you
    if (!best || sc > best.sc) best = { s, sc, fit };
  }
  return best;
}
function buildCard(ans, pick) {
  const s = pick.s; const p = PAL[s.pal];
  const suite = (ans.party === 'family' || ans.party === 'friends') ? s.suites[s.suites.length - 1] : (ans.party === 'two' ? s.suites[Math.min(1, s.suites.length - 1)] : s.suites[0]);
  const feelings = ans.feel.map(f => FEEL_WORD[f]).filter(Boolean);
  const feelText = feelings.length ? `For ${listNames(feelings)}` : 'For whatever you need most';
  const asked = ans.hour && byId[ans.hour];
  const why = ans.hour === s.id
    ? `${feelText}, at the hour you love most, ${PARTY_WORD[ans.party]}.`
    : `${feelText}, ${PARTY_WORD[ans.party]}.${asked ? ` You asked for ${asked.hourLabel.toLowerCase()}. In ${MONTHS[ans.month - 1]}, the season points here.` : ''}`;
  const seasonNote = pick.fit === 'best' ? `${MONTHS[ans.month - 1]} is one of the finest months to be here.` : (pick.fit === 'poor' ? `A note on ${MONTHS[ans.month - 1]}: ${s.season}` : s.season);
  const total = suite[3] * ans.nights;
  revealCard.style.setProperty('--r-accent', p.accent);
  revealCard.innerHTML = `
    <div class="reveal__img"><img ${pic(s.img, 'port', '(max-width: 900px) 100vw, 50vw')} alt="${esc(s.alt_)}"></div>
    <div class="reveal__body">
      <p class="eyebrow">Your sanctuary · ${s.n} · ${s.hourLabel}</p>
      <h2>${s.name}</h2>
      <p class="reveal__why">${why}</p>
      <ul class="reveal__plan">
        <li><b>Where</b><span>${s.region} · ${s.alt}</span></li>
        <li><b>When</b><span>${MONTHS[ans.month - 1]} · ${ans.nights} nights</span></li>
        <li><b>Stay</b><span>${suite[0]}, ${suite[1]} m² · ${suite[2]}</span></li>
        <li><b>First hour</b><span>${s.first}</span></li>
        <li><b>Indicative</b><span>${euro(total)} for the stay, before any wishes</span></li>
      </ul>
      <p class="reveal__note">${seasonNote}</p>
      <div class="reveal__actions">
        <button class="btn btn--solid" type="button" id="reveal-reserve">Reserve this journey</button>
        <button class="btn btn--ghost-light" type="button" id="reveal-again">Draw again</button>
        <button class="btn btn--ghost-light" type="button" data-open-from-reveal="${s.id}">Step inside</button>
      </div>
    </div>`;
  $('#reveal-reserve').addEventListener('click', () => closeDialog(reveal, () => { prefillReserve({ id: s.id, nights: ans.nights, guests: PARTY_GUESTS[ans.party], month: ans.month }); scrollToEl($('#reserve')); }));
  $('#reveal-again').addEventListener('click', () => runDraw(ans, s.id));
  $('[data-open-from-reveal]', revealCard).addEventListener('click', () => closeDialog(reveal, () => openSanctuary(s.id)));
}
function runDraw(ans, exclude) {
  drawTimers.forEach(clearTimeout); drawTimers = [];
  const pick = choose(ans, exclude); lastDraw = pick;
  revealCard.hidden = true; revealStage.hidden = false;
  envelope.classList.remove('is-open');
  $('#envelope-letter').style.backgroundImage = `url("${A}${pick.s.img}-p768.webp")`;
  $('#reveal-wait').textContent = 'The sky is choosing…';
  reveal.scrollTop = 0;
  const T = REDUCE ? [0, 0, 0] : [1800, 2300, 3700];
  drawTimers.push(setTimeout(() => { envelope.classList.add('is-open'); }, T[0]));
  drawTimers.push(setTimeout(() => { $('#reveal-wait').textContent = 'Sealed for you.'; }, T[1]));
  drawTimers.push(setTimeout(() => {
    buildCard(ans, pick); revealStage.hidden = true; revealCard.hidden = false; reveal.scrollTop = 0;
    shimmer(reveal, 110);
    const h = $('h2', revealCard); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
  }, T[2]));
}
composer.addEventListener('submit', e => {
  e.preventDefault();
  const ans = readAnswers();
  openDialog(reveal);
  runDraw(ans, null);
});
reveal.addEventListener('close', () => { drawTimers.forEach(clearTimeout); drawTimers = []; });

/* =========================================================
   Reserve
   ========================================================= */
const rForm = $('#reserve-form'); const rErr = $('#reserve-error'); const rDone = $('#reserve-done');
function prefillReserve({ id, nights, guests, month }) {
  if (id) $('#r-sanctuary').value = id;
  if (nights) $('#r-nights').value = nights;
  if (guests) $('#r-guests').value = String(Math.min(6, guests));
  if (month) {
    const now = new Date(); let y = now.getFullYear();
    if (month - 1 < now.getMonth() || (month - 1 === now.getMonth() && now.getDate() > 20)) y += 1;
    const d = new Date(Date.UTC(y, month - 1, 12));
    $('#r-arrival').value = d.toISOString().slice(0, 10);
  }
  rDone.hidden = true;
}
rForm.addEventListener('submit', e => {
  e.preventDefault();
  const name = $('#r-name').value.trim(); const email = $('#r-email').value.trim(); const arrival = $('#r-arrival').value;
  const nights = +$('#r-nights').value;
  const problems = [];
  if (!name) problems.push('your name');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) problems.push('an email address we can write to');
  if (!arrival) problems.push('an arrival date');
  if (!(nights >= 3)) problems.push('a stay of at least three nights');
  if (problems.length) { rErr.hidden = false; rErr.textContent = `Please add ${listNames(problems)}.`; rDone.hidden = true; return; }
  rErr.hidden = true;
  const s = byId[$('#r-sanctuary').value];
  const d = new Date(arrival + 'T12:00:00Z');
  const dateText = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const first = name.split(/\s+/)[0];
  rDone.innerHTML = `<p class="eyebrow">Request composed</p><h3>Thank you, ${esc(first)}.</h3>
    <p>${esc(s.name)}, ${esc(s.region)}. Arriving ${esc(dateText)} for ${nights} nights, ${esc($('#r-guests').value)} ${$('#r-guests').value === '1' ? 'guest' : 'guests'}. Your first hour there: ${esc(s.first.charAt(0).toLowerCase() + s.first.slice(1))}</p>
    <p>This site is a design concept, so nothing has been sent.</p>`;
  rDone.hidden = false; rDone.focus({ preventScroll: true });
  shimmer(rDone, 50);
});

/* =========================================================
   Grain texture
   ========================================================= */
(() => {
  if (!doc.classList.contains('has-grain')) return;
  const c = document.createElement('canvas'); c.width = c.height = 180;
  const x = c.getContext('2d'); const d = x.createImageData(180, 180);
  for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() > .5 ? 255 : 0; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = Math.random() * 20; }
  x.putImageData(d, 0, 0);
  try { $('.grain').style.setProperty('--grain', `url(${c.toDataURL('image/png')})`); } catch (e) { /* ignore */ }
})();

/* =========================================================
   Start
   ========================================================= */
measure();
setSkyOffset(0);
placeDial(5 * 60 + 42);
requestAnimationFrame(loop);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { queueMeasure(); drawSky(); });
})();
