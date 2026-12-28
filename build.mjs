// Builds the website from source.html: seven pages, with every drawing already in the HTML.
//   node build.mjs [https://address-of-the-site/]
// The address is only needed for link previews, the canonical links and the site map.
import {cp, mkdir, readFile, rm, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {browser, serve} from './chrome.mjs';

const HERE = import.meta.dirname, OUT = join(HERE, 'site'), BASE = process.argv[2] ?? '';
if (BASE && !/^https:\/\/.+\/$/.test(BASE)) throw new Error('The address must start with https:// and end with /');
const src = await readFile(join(HERE, 'source.html'), 'utf8');
const one = (re, what) => { const m = re.exec(src); if (!m) throw new Error('Not found in source.html: ' + what); return m[1]; };
const swap = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('Expected exactly once: ' + a.slice(0, 80)); return s.replace(a, () => b); };

const PAGES = [
  {id: 'pyramids', path: '', skip: 'basics', title: 'The pyramids of Giza', js: 'home', tab: 'The pyramids',
    about: 'Who built the pyramids of Giza, when and why? Drawings of the rooms inside, recent discoveries, and short answers to common questions.',
    alt: 'Drawing of the three pyramids of Giza side by side.'},
  {id: 'making', path: 'stone-and-people/', skip: 'quarries', title: 'Stone and people: the pyramids of Giza', js: 'stone', tab: 'Stone and people',
    about: 'Where the stone of the pyramids was cut, how it came to Giza by river, and what is known about the people who did the work.',
    alt: 'Title page: stone and people.'},
  {id: 'questions', path: 'questions/', skip: 'dating', title: 'Questions and mysteries: the pyramids of Giza', js: 'questions', tab: 'Questions and mysteries',
    about: 'Were they tombs? Were there booby traps, tunnels, secret numbers? What the finds show, and where experts do not agree.',
    alt: 'Title page: questions and mysteries.'},
  {id: 'plateau3d', path: 'map/', skip: 'p3v', title: 'The Giza plateau in 3D', js: 'map', tab: 'The plateau in 3D',
    about: 'Walk around the Giza plateau in 3D, as it may have looked in 2500 BC and as it looks today.',
    alt: '3D view of the Giza plateau with the three pyramids.'},
  {id: 'building', path: 'building/', skip: 'traces', title: 'How was the Great Pyramid built?', js: 'building', tab: 'How were they built?',
    about: 'What is known about how the Great Pyramid was built: ramps, sledges, crews and corners, and the four families of ideas.',
    alt: 'Drawing of the pyramid half built, with crews on a long ramp.'},
  {id: 'simulations', path: 'simulations/', skip: 'compare', title: 'The simulations: twelve plans for the Great Pyramid', js: 'simulations', tab: 'The simulations',
    about: 'Twelve plans for building the Great Pyramid, tested in a computer model. Watch each one grow in 3D.',
    alt: 'Title page: the simulations.'},
  {id: 'quiz', path: 'quiz/', skip: 'levels', title: 'The pyramid quiz', js: 'quiz', tab: 'Quiz',
    about: 'How much do you know about the pyramids of Giza? Ten questions a round, at three levels: curious, explorer and expert.',
    alt: 'Title page of the pyramid quiz.'},
];

// 1. let the browser draw everything once
await rm(OUT, {recursive: true, force: true});
await cp(join(HERE, 'static'), OUT, {recursive: true});
await cp(join(HERE, 'photos'), join(OUT, 'photos'), {recursive: true});
const chrome = await browser(), files = await serve(HERE);
const local = src.replace(/<link rel="stylesheet" href="https:\/\/fonts[^>]*>/, '');
await writeFile(join(OUT, 'draw.html'), local.replace(/s\.src='https:[^']*';s\.integrity='[^']*';s\.crossOrigin='anonymous'/, "s.src='assets/three-r128.min.js'"));
const p = await chrome.page({width: 1600, height: 1000});
await p.open(files.url + 'site/draw.html');
const empty = [...src.matchAll(/<(\w+)[^>]*\sid="([\w-]+)"[^>]*><\/\1>/g)].map(m => m[2]).filter(i => !/^(p3(?!l$)|[vw]3|qz)/.test(i));
const drawn = await p.run(ids => Object.fromEntries(ids.map(i => [i, document.getElementById(i).innerHTML])), empty);
const weak = await p.run(() => Object.fromEntries([...document.querySelectorAll('#v3p option')].map(o => { const [bad, v] = o.dataset.weak.split('|'); return [o.value, [+bad, v]]; })));
const names = await p.run(() => Object.fromEntries([...document.querySelectorAll('#v3p option')].map(o => [o.value, o.textContent])));
if (p.errors.length) throw new Error(p.errors.join('\n'));
for (const i of empty) if (!drawn[i]) throw new Error('Nothing was drawn in #' + i);

// 2. a still picture of the 3D map, shown while it loads and when scripts are off
await p.open(files.url + 'site/draw.html?3d#plateau3d');
if (!await p.until(() => window.THREE && !document.getElementById('p3m').textContent, 60000)) throw new Error('The 3D map did not load');
await p.run(() => {
  const s = document.createElement('style');
  s.textContent = '#p3v{position:fixed!important;inset:0;height:auto!important;max-height:none!important;z-index:99}#p3v>:not(canvas){display:none!important}';
  document.head.append(s);
});
await new Promise(ok => setTimeout(ok, 2500));
await writeFile(join(OUT, 'assets/plateau.jpg'), await p.shot({format: 'jpeg', quality: 80}));
files.stop();

// 3. styles
const FONTS = [['Figtree', 'figtree', '400 600'], ['Gabarito', 'gabarito', '600 800']].flatMap(([n, f, w]) => [
  ['latin-ext', 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF'],
  ['latin', 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'],
].map(([k, u]) => `@font-face{font-family:${n};font-style:normal;font-weight:${w};font-display:swap;src:url(fonts/${f}-${k}.woff2) format("woff2");unicode-range:${u}}`)).join('\n');
await writeFile(join(OUT, 'assets/style.css'), FONTS + '\n' + one(/<style>\n?([\s\S]*?)<\/style>/, 'styles')
  + '.p3view{background-image:url(plateau.jpg);background-size:cover;background-position:center}\n');

// 4. scripts, one per page
const part = n => one(new RegExp(`//@part ${n}\\n([\\s\\S]*?)//@end\\n`), 'part ' + n).replace(/\n\/\/@test\n[\s\S]*?\/\/@endtest\n/, '');
const load = one(/\n(const load=.*)\n/, 'load').replace(/s\.src='[^']*';s\.integrity='[^']*';s\.crossOrigin='anonymous'/, 's.src=LIB');
const css = one(/\n(const css=v=>.*)\n/, 'css');
const LIB = "const LIB=new URL('three-r128.min.js',document.currentScript.src).href;\n";
let building = swap(part('building'), one(/\n(const load=.*)\n/, 'load'), load);
building = swap(building, 'const names={};for(const f of [...F,...NE,...FA])names[f.k]=f.n;', `const names=${JSON.stringify(names)};`);
building = swap(building, 'const weak={};for(const f of [...F,...NE,...FA])weak[f.k]=[f.fail?1:0,f.v];', `const weak=${JSON.stringify(weak)};`);
const map = swap(part('map'), "document.addEventListener('pageshown',()=>{if(!pg.hidden)start3()});", 'start3();');
const js = {
  home: `{const M=__MOVED__,to=M[location.hash.slice(1)];if(to)location.replace(to+location.hash)}\n` + part('home') + part('keys') + `{${LIB}let loading=null;\n${one(/\n(const still=.*)\n/, 'still')}\n${load}\n${part('walk')}${part('stroll')}}\n`,
  quiz: part('quiz'),
  stone: part('stone'),
  questions: '',
  map: `{${LIB}${part('fly')}${part('land')}const el=q=>document.getElementById(q);let loading=null;\n${one(/\n(const still=.*)\n/, 'still')}\n${load}\n${swap(css, 'dlg.append(p)', 'document.body.append(p)')}\n${part('walk')}${part('khafre')}${part('menkaure')}${part('west')}${part('east')}${part('details')}${part('works')}${part('access')}${part('tourists')}${part('today')}${part('central')}${part('tombs')}${map}}\n${part('keys')}`,
  building: part('corner') + part('sliders'),
  simulations: `{${LIB}${part('fly')}${part('land')}const H=146.6,B=115.2,hw=z=>B*(1-z/H);\n${one(/\n(const prow=.*)\n/, 'prow')}\n${part('charts')}${part('films')}${building}}\n}\n`,
};


// 5. pages
const foot = one(/(<footer[\s\S]*?<\/footer>)/, 'footer').replace('About this page', 'About this site').replace(/<\/div><\/footer>/, '<p><a href="#page-top">Back to the top</a></p></div></footer>');
const walk = one(/(<dialog class="v3" id="w3d"[\s\S]*?<\/dialog>)/, 'walk');
const button = one(/(<button type="button" id="pagesB"[\s\S]*?<\/button>)/, 'page menu');
const dialog = one(/(<dialog class="v3"[\s\S]*?<\/dialog>)/, 'dialog');
for (const q of PAGES) q.html = one(new RegExp(`(<main id="${q.id}"[\\s\\S]*?</main>)`), q.id);
const home = new Map(PAGES.flatMap(q => [...q.html.matchAll(/\sid="([\w-]+)"/g)].map(m => [m[1], q])));
// links from before the main page was split still arrive: the front page sends them on
const moved = Object.fromEntries([...home].filter(([i, q]) => ['making', 'questions', 'plateau3d'].includes(q.id) && new RegExp(`<section[^>]* id="${i}"`).test(q.html)).map(([i, q]) => [i, q.path]));
js.home = js.home.replace('__MOVED__', () => JSON.stringify(moved));
const later = [...home].filter(([i, q]) => q.id === 'simulations' && (new RegExp(`<section[^>]* id="${i}"`).test(q.html) || i === 'repair' || i === 'scope')).map(([i]) => i);
js.map = `if(location.hash==='#plateau')location.replace('../#plateau');\n` + js.map;
js.building = `{const h=location.hash.slice(1);if(h.startsWith('3d=')||${JSON.stringify(later)}.includes(h))location.replace('../simulations/'+location.hash)}\n` + js.building;
for (const [n, s] of Object.entries(js)) await writeFile(join(OUT, `assets/${n}.js`), part('colours') + s);
const NOJS = '#turnPuzzle[hidden],[data-in][hidden]{display:block!important}.p3n,.p3view .z,.pad,.p3top2,.p3bar,.dials,.grab,#turnHint,#turnAngle,#turnSolve,#turnGrip,[data-v3],[data-walk],.pickrow,.pages>button,.lv{display:none!important}.pages>div{display:flex!important}';
for (const q of PAGES) {
  const up = q.path ? '../' : '';
  const links = s => s.replace(/href="#3d=/g, `href="${q.id === 'simulations' ? '' : up + 'simulations/'}#3d=`).replace(/src="photos\//g, `src="${up}photos/`).replace(/href="#([\w-]+)"/g, (all, i) => {
    const to = home.get(i);
    if (i === 'page-top') return all;
    if (!to) throw new Error('Link to nowhere: #' + i);
    if (to === q && i !== q.id) return all;
    return `href="${up + to.path || './'}${i === to.id ? '' : '#' + i}"`;
  });
  let body = q.html.replace(/<main id="([\w-]+)"[^>]*>/, '<main id="$1">');
  for (const i of empty) body = body.replace(new RegExp(`(<(\\w+)[^>]*\\sid="${i}"[^>]*>)(</\\2>)`), (_, a, t, b) => a + drawn[i] + b);
  const tabs = PAGES.map(o => `<a href="${up + o.path || './'}"${o === q ? ' aria-current="page"' : ''}>${o.tab}</a>`).join('');
  const share = BASE ? `<link rel="canonical" href="${BASE + q.path}"><meta property="og:url" content="${BASE + q.path}"><meta property="og:image" content="${BASE}assets/share-${q.js}.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${q.alt}"><meta name="twitter:card" content="summary_large_image">\n` : '';
  const html = `<!DOCTYPE html>
<html lang="en" id="page-top"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>${q.title}</title>
<meta name="description" content="${q.about}">
<meta property="og:type" content="website"><meta property="og:title" content="${q.title}"><meta property="og:description" content="${q.about}">
${share}<link rel="icon" href="${up}icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="${up}assets/icon-180.png">
<link rel="preload" href="${up}assets/fonts/figtree-latin.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="${up}assets/fonts/gabarito-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${up}assets/style.css"><noscript><style>${NOJS}</style></noscript></head><body>
<a class="skip" href="#${q.skip}">Skip to content</a>
<noscript><p style="padding:12px 16px;margin:0">The 3D views and sliders need JavaScript. The text and the drawings work without it.</p></noscript>
<nav class="pages" aria-label="Pages">${button.replace(/<span>.*?<\/span>/, `<span>${q.tab}</span>`)}<div id="pagesL">${tabs}</div></nav>
${links(body)}
${foot}
${{simulations: dialog + '\n', home: walk + '\n'}[q.js] ?? ''}<script src="${up}assets/${q.js}.js"></script></body></html>
`;
  await mkdir(join(OUT, q.path), {recursive: true});
  await writeFile(join(OUT, q.path, 'index.html'), html);
}
await writeFile(join(OUT, '404.html'), `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Page not found</title><style>:root{color-scheme:light dark}body{font:18px/1.6 Figtree,system-ui,sans-serif;margin:0;padding:15vh max(5vw,20px);background:#8fd3e3;color:#10262e}main{max-width:34em;margin:auto}h1{font-size:clamp(28px,7vw,44px);line-height:1.1}a{color:inherit;font-weight:600;display:inline-block;padding:10px 0}svg{display:block;width:180px}@media(prefers-color-scheme:dark){body{background:#0a2530;color:#f3ead0}}</style></head><body><main><svg viewBox="0 0 180 115" aria-hidden="true"><path d="M0 115L90 0L180 115Z" fill="#f6dc94"/><path d="M90 0L180 115H138Z" fill="#e9c56c"/></svg><h1>This page does not exist</h1><p><a href="${BASE || '/'}">Go to the pyramids of Giza</a></p></main></body></html>\n`);
await writeFile(join(OUT, 'robots.txt'), 'User-agent: *\nAllow: /\n' + (BASE ? `Sitemap: ${BASE}sitemap.xml\n` : ''));
if (BASE) await writeFile(join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${PAGES.map(q => `<url><loc>${BASE + q.path}</loc></url>`).join('')}</urlset>\n`);
// Vercel: pages always end in a slash, or their relative links would break.
await writeFile(join(OUT, 'vercel.json'), JSON.stringify({trailingSlash: true}));
await rm(join(OUT, 'draw.html'));

// 6. pictures for link previews, and the phone icon
const site = await serve(OUT);
for (const q of PAGES) {
  const s = await chrome.page({width: 1200, height: 630});
  await s.open(site.url + q.path);
  if (q.js === 'map') await s.until(() => !document.getElementById('p3m').textContent, 60000);
  await s.run(async () => { await document.fonts.ready; await new Promise(ok => setTimeout(ok, 1500)); });
  await writeFile(join(OUT, `assets/share-${q.js}.png`), await s.shot());
}
const i = await chrome.page({width: 180, height: 180});
await i.open(site.url + 'icon.svg');
await writeFile(join(OUT, 'assets/icon-180.png'), await i.shot());
site.stop(); chrome.stop();
console.log('Built site' + (BASE ? ' for ' + BASE : ' (no address yet, so no link previews)'));
