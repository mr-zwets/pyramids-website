// Checks the built website in a real browser: node check.mjs   (run build.mjs first)
// Or a third at a time, each under a minute: node check.mjs 1, then 2, then 3. Not at once: the 3D views then get too slow and fail for no reason.
import {join} from 'node:path';
import {readFile} from 'node:fs/promises';
import {browser, serve} from './chrome.mjs';
import {wrong, count} from './sizes.mjs';

const OUT = join(import.meta.dirname, 'site'), PAGES = ['', 'stone-and-people/', 'questions/', 'map/', 'building/', 'simulations/', 'quiz/'];
const site = await serve(OUT, '/some/folder/'), chrome = await browser();  // a folder, as on a free GitHub address
const only = process.argv[2], part = n => !only || only === String(n);
if (only && !/^[1-5]$/.test(only)) throw new Error('Part must be 1 to 5');
let bad = 0, good = 0;
const say = (ok, what, more = '') => { if (ok) good++; else { bad++; console.log('FAIL', what, more); } };
const wait = ms => new Promise(ok => setTimeout(ok, ms));
const clean = (p, what) => {
  say(!p.errors.length, what + ': no script errors, nothing missing', p.errors.join(' | '));
  const out = p.requests.filter(u => !u.startsWith(site.url) && !/^(data|blob):/.test(u) && !u.endsWith('/favicon.ico'));
  say(!out.length, what + ': nothing loaded from other sites', out.join(' '));
};
const ready = () => !!window.THREE && !document.getElementById('p3m').textContent;

const layout = async (path, width, dark) => {
  const p = await chrome.page({width, height: 800, dark, touch: width < 600}), what = `/${path} at ${width}${dark ? ' dark' : ''}`;
  await p.open(site.url + path); await wait(500);
  const r = await p.run(() => {
    for (const d of document.querySelectorAll('details')) d.open = true;  // folded parts must fit too
    const ids = [...document.querySelectorAll('[id]')].map(e => e.id);
    return {over: document.documentElement.scrollWidth - innerWidth, h1: document.querySelectorAll('h1').length, twice: ids.filter((e, i) => ids.indexOf(e) !== i),
      empty: [...document.querySelectorAll('main svg')].filter(e => !e.innerHTML.trim()).map(e => e.id), font: document.fonts.check('16px Figtree'),
      mark: document.querySelectorAll('[aria-current=page]').length, skip: !!document.querySelector(document.querySelector('.skip').hash)};
  });
  say(r.over <= 0 && r.h1 === 1 && !r.twice.length && !r.empty.length && r.font && r.mark === 1 && r.skip, what + ': layout', JSON.stringify(r));
  clean(p, what); await p.close();
};
// a round of the quiz at every level: all right, then all wrong; a second round brings new questions first
const quiz = async width => {
  const p = await chrome.page({width, height: 800, touch: width < 600}); await p.open(site.url + 'quiz/');
  const r = await p.run(() => {
    const $ = q => document.querySelector(q), bad = [], lists = [...document.querySelectorAll('.qzl')];
    if (lists.some(q => q.offsetHeight)) bad.push('answers in view');
    const play = (k, right) => { const seen = [], n = $('#qzbox');
      for (let i = 0; i < 10; i++) { const h = $('#qzq h3').textContent, li = [...lists[k].querySelectorAll('ol>li')].find(q => q.querySelector('h3').textContent === h); seen.push(h); if (!li) return bad.push('unknown ' + h);
        const g = li.querySelector('.rng')?.dataset; if (g) { const s = $('#qzq input'); if (!$('#qzq .sl .go').disabled) bad.push('counts too early'); s.value = right ? g.value : g.max; s.dispatchEvent(new Event('input')); if (right && +s.value !== +g.value) bad.push('cannot reach ' + h); if (!right && g.max - g.value <= +g.near) bad.push('too easy ' + h); $('#qzq .sl .go').click(); }
        else [...document.querySelectorAll('#qzq .opts button')].find(b => 'ok' in b.dataset === right).click();
        const t = $('#qzq .tellq p').textContent; if (right !== /^(Right|Close)/.test(t) || !$('#qzq .tellq a')) bad.push('answer ' + h); if (document.documentElement.scrollWidth > innerWidth) bad.push('wide ' + h); $('#qzq .tellq .go').click(); }
      if ($('#qzq h3').textContent !== (right ? '10 of 10' : '0 of 10')) bad.push('score ' + $('#qzq h3').textContent); if (document.querySelectorAll('.qzt .in').length !== (right ? 10 : 0)) bad.push('stones'); return seen; };
    document.querySelectorAll('[data-level]').forEach((b, k) => { b.click(); const a = play(k, true), n = document.querySelectorAll('#qzq .gos button').length; if (n !== (k < 2 ? 2 : 1)) bad.push('next level'); [...document.querySelectorAll('#qzq .gos button')].at(-1).click(); const c = play(k, false), all = lists[k].querySelectorAll('ol>li').length; if (new Set([...a, ...c]).size !== Math.min(20, all)) bad.push('second round'); });
    return bad;
  });
  say(!r.length, `quiz ${width}`, r.join(' | ')); clean(p, 'quiz ' + width); await p.close();
};
const links = async () => {
  const p = await chrome.page(), all = new Map();
  for (const q of PAGES) { await p.open(site.url + q); all.set(site.url + q, await p.run(() => ({ids: [...document.querySelectorAll('[id]')].map(e => e.id), to: [...document.querySelectorAll('a[href]')].map(a => a.href)}))); }
  const own = [...all.values()].flatMap(v => v.to).filter(u => u.startsWith(site.url));
  const dead = own.filter(u => { const [a, h] = u.split('#'), t = all.get(a); return !t || h && !t.ids.includes(h) && !h.startsWith('3d='); });
  say(own.length > 30 && !dead.length, `${own.length} links inside the site`, dead.join(' ')); await p.close();
};
// the main page was split: links to its old sections must still arrive, and the page menu must work on a phone
const old = async () => {
  for (const [id, path, from = ''] of [['quarries', 'stone-and-people/'], ['slaves', 'stone-and-people/'], ['views', 'questions/'], ['after', 'questions/'], ['whygiza', 'map/'], ['plateau', '', 'map/'], ['dating', 'questions/'], ['mystery', ''], ['compare', 'simulations/', 'building/'], ['trust', 'simulations/', 'building/'], ['repair', 'simulations/', 'building/']]) {
    const p = await chrome.page(); await p.open(site.url + from + '#' + id);
    say(await p.until(`() => (location.href === ${JSON.stringify(site.url + path + '#' + id)}) && Math.abs(document.getElementById('${id}')?.getBoundingClientRect().top) < 3`, 8000), 'old link #' + id); await p.close();
  }
};
// a tile on the basics page opens its film; an old film link still works; the walk inside runs
const tiles = async () => {
  for (const from of ['simulations/#3d=edge', 'building/#3d=edge']) {
    const p = await chrome.page({width: 700, height: 600}); await p.open(site.url + from);
    say(await p.until(() => document.getElementById('v3d')?.open && document.getElementById('v3c').dataset.film === 'edge', 30000), 'film link ' + from); clean(p, 'film link'); await p.close();
  }
  const p = await chrome.page({width: 700, height: 600}); await p.open(site.url + 'simulations/'); await p.run(() => document.querySelector('[data-granite]').click());
  say(await p.until(() => !!document.getElementById('v3c').dataset.tale, 30000), 'button opens the granite film'); clean(p, 'granite button'); await p.close();
};
const walk = async (width, height) => {
  const p = await chrome.page({width, height, touch: width < 600}); await p.open(site.url);
  const r = await p.run(async () => {
    const g = i => document.getElementById(i), w = ms => new Promise(ok => setTimeout(ok, ms)), till = async f => { for (let i = 0; i < 300; i++) { if (f()) return true; await w(50); } return false; }, bad = [], q = g('w3c').dataset;
    document.querySelector('[data-walk]').click(); if (!await till(() => +q.u > .01)) return ['does not walk']; g('w3b').click(); const h = g('w3c').offsetHeight, names = new Set();
    for (const [i, b] of [...g('w3k').children].entries()) { b.click(); if (!await till(() => b.getAttribute('aria-current') === 'step')) bad.push('place ' + (i + 1)); names.add(g('w3n').textContent); if (g('w3c').offsetHeight !== h) bad.push('the window shifts at ' + (i + 1)); if (g('w3s').scrollHeight > g('w3s').offsetHeight + 1) bad.push('long text ' + (i + 1)); }
    if (names.size !== 6 || !/43 m above/.test(g('w3p').textContent)) bad.push('names'); g('w3x').click(); if (g('w3d').open) bad.push('stays open'); return bad;
  });
  say(!r.length, `walk inside ${width}`, r.join(' | ')); clean(p, 'walk inside'); await p.close();
};
const menu = async (path, width) => {
  const p = await chrome.page({width, height: 740, touch: width < 600}); await p.open(site.url + path);
  const r = await p.run(() => {
    const b = document.getElementById('pagesB'), l = document.getElementById('pagesL'), h1 = document.querySelector('h1').getBoundingClientRect().top, seen = e => e.getBoundingClientRect().height > 0, o = [], small = innerWidth <= 820;
    if (seen(b) !== small || seen(l) === small) o.push('wrong menu'); if (!small) return o;
    if (b.querySelector('span').textContent !== l.querySelector('[aria-current]').textContent) o.push('wrong name');
    b.click(); if (!seen(l) || b.getAttribute('aria-expanded') !== 'true' || [...l.children].some(a => a.getBoundingClientRect().height < 44)) o.push('does not open');
    if (document.querySelector('h1').getBoundingClientRect().top !== h1) o.push('the page shifts'); b.click(); if (seen(l)) o.push('does not close'); return o;
  });
  say(!r.length, `page menu /${path} ${width}`, r.join()); clean(p, 'page menu'); await p.close();
};
const noScript = async path => {
  const p = await chrome.page({js: false}); await p.open(site.url + path);
  const html = (await readFile(join(OUT, path, 'index.html'), 'utf8')).replace(/<noscript>[\s\S]*?<\/noscript>/g, '');
  say(!/<svg[^>]*><\/svg>/.test(html) && html.length > 10000, `/${path} without scripts: drawings are in the page`);
  say(!p.errors.length, `/${path} without scripts: loads`, p.errors.join()); await p.close();
};
const home = async () => {
  const p = await chrome.page(); await p.open(site.url);
  const r = await p.run(() => ['menkaure', 'khafre', 'khufu'].map(k => { document.querySelector(`[data-see=${k}]`).click(); return [...document.querySelectorAll('[data-in]')].filter(e => !e.hidden).every(e => e.dataset.in === k); }));
  say(r.every(Boolean), 'inside the pyramids: all three buttons', r.join()); clean(p, 'home buttons'); await p.close();
};
const sliders = async () => {
  const p = await chrome.page(); await p.open(site.url + 'simulations/');
  const a = await p.run(() => { const t = document.getElementById('what').textContent, d = document.getElementById('d1'); d.value = 7; d.dispatchEvent(new Event('input')); return t !== document.getElementById('what').textContent; });
  await p.open(site.url + 'building/');
  const b = await p.run(() => {
    const $ = q => document.querySelector(q), red = () => document.querySelectorAll('#turnCrew [stroke*=granite]').length, n = () => +/^\d+/.exec($('#turnResult').textContent)?.[0], o = [red() === n() && red() > 40];
    $('#turnSolve').click(); o.push(red() === 0 && /98 people/.test($('#turnResult').textContent)); return o.every(Boolean);
  });
  say(b, 'corner puzzle: starts over the edge, has an answer');
  say(a, 'sliders change the bars'); clean(p, 'sliders'); await p.close();
};
const half = async (width, touch) => {
  const p = await chrome.page({width, height: 844, touch}); await p.open(site.url + 'stone-and-people/');
  const r = await p.run(() => {
    const $ = q => document.querySelector(q), s = $('#stone'), see = q => getComputedStyle($(q)).visibility === 'visible', o = {}, h = s.offsetHeight, set = v => { $('#hg').value = v; $('#hg').dispatchEvent(new Event('input')); };
    o.asks = see('#stone .ask') && !see('#stone .tell') && !see('#cut2 .ans'); o.quiet = !/65/.test($('#cut2').ariaLabel); set(30); $('#hb').click(); o.told = /65 percent/.test($('#cut2').ariaLabel); o.tells = see('#stone .tell') && see('#cut2 .ans') && !see('#stone .ask'); o.half = $('#ho').textContent === 'Below 30 m: 50%';
    const box = q => $(q).getBoundingClientRect(); o.apart = box('#hg').right <= box('#hb').left && box('#ho').bottom <= box('#hg').top + 1; set(140); o.still = s.offsetHeight === h; o.one = document.querySelectorAll('#cut2 .grab').length === 1; return o;
  });
  say(Object.values(r).every(Boolean), `guess where half the stone lies ${width}`, JSON.stringify(r)); clean(p, 'guess'); await p.close();
};
// Years per height: twelve plans, the bars add up to the total in the line below, and nothing moves when the plan changes.
const heights = async width => {
  const p = await chrome.page({width, height: 844, touch: width < 600}); await p.open(site.url + 'simulations/');
  const r = await p.run(() => {
    const $ = i => document.getElementById(i), h = document.body.offsetHeight, bad = [], all = [...$('hp').options].map(o => o.value);
    for (const v of all) {
      $('hp').value = v; $('hp').dispatchEvent(new Event('change'));
      const bars = [...$('byheight').querySelectorAll('text')].map(t => t.textContent).filter(t => /^\d+\.\d$/.test(t)).reduce((a, t) => a + +t, 0), said = $('byheightsay').textContent.match(/\d+\.\d/g).map(Number);
      if (Math.abs(bars - said[0]) > .8 || Math.abs(said[1] + said[2] + said[3] - said[0]) > .16) bad.push(v + ' ' + bars + ' ' + said);
      if (document.body.offsetHeight !== h) bad.push(v + ' moves the page');
    }
    return {n: all.length, bad};
  });
  say(r.n === 12 && !r.bad.length, `years per height ${width}`, JSON.stringify(r)); clean(p, 'years per height'); await p.close();
};
// The pulling tool gives the numbers of the simulator (compute_haul_force_bound), and nothing moves when it changes.
const pulling = async width => {
  const p = await chrome.page({width, height: 844, touch: width < 600}); await p.open(site.url + 'building/');
  const r = await p.run(() => {
    const $ = i => document.getElementById(i), h = document.body.offsetHeight, bad = [];
    for (const [w, s, t, people] of [[1, 11.5, "clay", 60], [0, 0, "roll", 3], [1, 0, "dry", 117], [3, 8, "damp", 318], [4, 22, "clay", 798], [6, 11.5, "clay", 1436], [6, 5, "roll", 392], [7, 25, "dry", 5194], [7, 25, "roll", 1774], [2, 15, "clay", 134]]) {
      $('pw').value = w; $('ps').value = s; $('pt').value = t; $('pt').dispatchEvent(new Event('input'));
      const dots = $('pullpic').querySelector('path').getAttribute('d').split('M').length - 1, b = $('pullpic').querySelector('path').getBBox();
      if (dots !== people || b.y + b.height > 190 || b.x + b.width > 640) bad.push([w, s, t, dots, people, b.x + b.width, b.y + b.height]);
      if (document.body.offsetHeight !== h) bad.push([w, s, t, 'moves the page', document.body.offsetHeight - h]);
    }
    return bad;
  });
  say(!r.length, `pulling tool ${width}`, JSON.stringify(r)); clean(p, 'pulling tool'); await p.close();
};
const keys = async (width, path) => {
  const p = await chrome.page({width, height: 844, touch: width < 600}); await p.open(site.url + path);
  const r = await p.run(path => {
    const out = [], $ = i => document.getElementById(i);
    for (const [id, see] of [['map'], ['cut', 'khufu'], ['cutf', 'khafre'], ['cutm', 'menkaure']]) {
      if (see) document.querySelector(`[data-see=${see}]`).click();
      const pic = $(id).parentElement, panel = pic.parentElement.parentElement, note = panel.querySelector('.key-note'), rows = [...panel.nextElementSibling.children], h = document.body.offsetHeight, spots = [...pic.querySelectorAll('.key-spot')];
      const bad = spots.filter(b => { const q = b.getBoundingClientRect(); pic.dispatchEvent(new MouseEvent('click', {detail: 1, clientX: q.x + q.width / 2, clientY: q.y + q.height / 2}));
        const on = rows.filter(l => l.classList.contains('key-current')), said = note.querySelector('[role=status]').textContent; return on.length !== 1 || !(id === 'map' ? said.includes(on[0].textContent.replace(/^\d+/, '').split(',')[0]) && said.length > 24 : said.endsWith(on[0].textContent.replace(/^\d+/, ''))) || b.ariaLabel && !said.startsWith(b.ariaLabel) || document.body.offsetHeight !== h; });
      if (spots.length < rows.length || bad.length || note.offsetWidth > innerWidth) out.push(id + ' ' + spots.length + ' ' + bad.map(b => b.ariaLabel));
    }
    return out;
  }, path);
  say(!r.length, `numbers in the drawings explain themselves ${width}`, r.join(' | ')); clean(p, 'numbers'); await p.close();
};
// Every film at eight moments: something moves on it, everything is inside the picture, and no ramp a road starts from is gone.
const films = async half => {
  const p = await chrome.page({width: 900, height: 760}); await p.open(site.url + 'simulations/');
  const r = await p.run(async half => {
    const $ = i => document.getElementById(i), w = ms => new Promise(ok => setTimeout(ok, ms)), bad = [];
    document.querySelector('[data-v3]').click(); for (let i = 0; i < 150 && (!window.THREE || $('v3m').textContent); i++) await w(100);
    const keys = [...$('v3p').options].map(o => o.value).filter((_, i) => i % 2 === half);
    const goTo = async f => { $('v3y').value = Math.round($('v3y').max * f); $('v3y').dispatchEvent(new Event('input')); for (let i = 0; i < 100 && $('v3c').dataset.year !== $('v3y').value; i++) await w(20); };
    for (const k of keys) {
      $('v3p').value = k; $('v3p').dispatchEvent(new Event('change')); await w(150);
      for (const f of [.1, .3, .5, .7, .85, .97]) {
        $('v3y').value = Math.round($('v3y').max * f); $('v3y').dispatchEvent(new Event('input')); for (let i = 0; i < 100 && ($('v3c').dataset.film !== k || $('v3c').dataset.year !== $('v3y').value); i++) await w(20);
        const q = $('v3c').dataset; if (f < .8 && !(+q.teams > 0)) bad.push(`${k} ${f}: nobody at work`); if (!/^(Fails in our model|Biggest open question): ./.test($('v3p2').textContent)) bad.push(k + ': weak point missing'); if (+q.out > 0) bad.push(`${k} ${f}: ${q.out} outside the picture`);
      }
    }
    let boat = false; // the moment differs per plan
    for (let f = .1; f < .6 && !boat; f += .05) { await goTo(f); boat = /Granite arrives by boat/.test($('v3s').textContent); }
    if (!boat) bad.push('no granite boat');
    // The granite goes to the way up of its plan, never straight to a wall.
    for (const k of keys) {
      $('v3p').value = k; $('v3p').dispatchEvent(new Event('change')); for (let i = 0; i < 100 && $('v3c').dataset.film !== k; i++) await w(20); let to = '';
      for (let f = .1; f < .6 && !to; f += .01) { await goTo(f); if (/^The granite goes/.test($('v3s').textContent)) to = $('v3c').dataset.road; }
      if (to !== ({hide: 'track', edge: 'channel', roads: 'channel'}[k] ?? 'ramp')) bad.push(`${k}: granite goes to "${to}"`);
      // The blocks come up straight behind the ramp, not past its foot and back.
      if (to === 'ramp' && $('v3c').dataset.track !== 'behind') bad.push(`${k}: the track doubles back to the ramp`);
    }
    $('v3y').value = $('v3y').max * .4; $('v3y').dispatchEvent(new Event('input')); const h = $('v3d').scrollHeight; $('v3f').click(); for (let i = 0; i < 40 && !$('v3c').dataset.near; i++) await w(100); if (!$('v3c').dataset.near) bad.push('no close-up'); $('v3f').click(); $('v3q').click(); if ($('v3w').hidden || !/Not counted/.test($('v3w').textContent)) bad.push('no scope'); $('v3q').click(); if ($('v3d').scrollHeight !== h) bad.push('window shifts');
    return bad;
  }, half);
  say(!r.length, `building films ${half + 1}`, r.join(' | ')); clean(p, 'films'); await p.close();
};
const rows = async width => {
  const p = await chrome.page({width, height: 844, touch: width < 600}); await p.open(site.url + 'simulations/');
  const r = await p.run(() => {
    const $ = q => document.querySelector(q), all = [...document.querySelectorAll('.plan')], o = {}; o.twelve = all.length === 12 && all.every(d => !d.open && d.querySelectorAll('article').length === 1);
    o.opens = all.every(d => { d.querySelector('summary').click(); const b = d.querySelector('article').getBoundingClientRect(), g = d.querySelector('.go').getBoundingClientRect(); return d.open && b.height > 200 && g.width > 50 && b.right <= innerWidth && d.querySelector('h3').textContent === d.querySelector('summary span').firstChild.textContent; });
    const top = $('#compare').getBoundingClientRect().top, m = $('.nav details'); $('.nav summary').click(); o.menu = m.open && $('#compare').getBoundingClientRect().top === top; m.querySelector('a').click(); o.shut = !m.open;
    o.topics = [...document.querySelectorAll('main section[id]')].every(q => m.querySelector(`a[href$="#${q.id}"]`)); return o;
  });
  say(Object.values(r).every(Boolean), `twelve plans open, menu ${width}`, JSON.stringify(r)); clean(p, 'plans list'); await p.close();
};
const ramp = async () => {
  const p = await chrome.page({width: 390, height: 844, touch: true}); await p.open(site.url + 'building/');
  const to = await p.run(() => document.querySelector('#giant a[href*="p3fr"]').href); await p.open(to);
  say(await p.until(() => /straight ramp.*Far too big/.test(document.getElementById('p3t').textContent) && document.getElementById('p3fr').checked && document.querySelector('.pin.fail').style.visibility === 'visible', 40000), 'link opens the map with the giant ramp'); clean(p, 'giant ramp'); await p.close();
};
// "Follow the granite": every plan has its own slow film of one beam, with as many people as the simulator asks for
const CREW = {steep: 882, rubble: 781, leaning: 723, ledge: 723, two: 886, channel: 523, outside: 662, roads: 530, edge: 530, riders: 492, inside: 478, hide: 72};
// Not from the simulator: our own sum for the extra pull beside the 80 tonne weight, 273 kN at a friction of 0.2 and 375 N each, in 16 files of 46
const HEAVE = 736;
const granite = async (width, height, list) => {
  const p = await chrome.page({width, height, touch: width < 600}); await p.open(site.url + 'simulations/');
  const r = await p.run(async (list, crew, HEAVE) => {
    const $ = i => document.getElementById(i), w = ms => new Promise(ok => setTimeout(ok, ms)), q = $('v3c').dataset, bad = [], till = async f => { for (let i = 0; i < 300; i++) { if (f()) return true; await w(30); } return false; };
    const pull = async v => { $('v3y').value = v; $('v3y').dispatchEvent(new Event('input')); };
    document.querySelector('[data-v3]').click(); await till(() => q.year);
    // the usual film: the road from the quay is only there while the granite comes in
    for (const [f, on] of [[.05, ''], [.9, '']]) { await pull(Math.round($('v3y').max * f)); await till(() => q.year === $('v3y').value); if (q.lane !== on) bad.push(`road at ${f}`); }
    let seen = false; for (let f = .1; f < .6 && !seen; f += .02) { await pull(Math.round($('v3y').max * f)); await till(() => q.year === $('v3y').value); seen = q.lane === '1'; } if (!seen) bad.push('the road never comes');
    const year = $('v3y').value, share = year / $('v3y').max, view = document.querySelector('.v3 .view'); let h;
    $('v3g').click(); if (!await till(() => q.tale)) return ['does not start'];
    for (const k of list) {
      $('v3p').value = k; $('v3p').dispatchEvent(new Event('change')); await till(() => q.film === k && q.tale === '1'); $('v3b').textContent === 'Pause' && $('v3b').click();
      // the window is as high as in the usual film of the same plan
      $('v3g').click(); await till(() => !q.tale); h = view.offsetHeight;
      // a plan with another length comes back at the same share of the work, never past its end
      if (!await till(() => Math.abs(q.year / $('v3y').max - share) < .005)) bad.push(`${k}: back at ${q.year} of ${$('v3y').max}, not at ${share.toFixed(2)}`);
      $('v3g').click(); await till(() => q.tale === '1'); $('v3b').textContent === 'Pause' && $('v3b').click();
      const steps = [...$('v3k').children]; let most = 0; if (steps.length < 7) bad.push(`${k}: ${steps.length} scenes`);
      for (const [i, b] of steps.entries()) {
        b.click(); if (!await till(() => q.tale === String(i + 1))) { bad.push(`${k}: scene ${i + 1} does not come`); continue; }
        if (k === 'riders' && /Counterweight/.test(b.textContent)) { if (+q.people !== HEAVE) bad.push(`${k}: ${q.people} people beside the counterweight`); } else if (i > 2) most = Math.max(most, +q.people); if ($('v3s').textContent.length > 84 || $('v3s').scrollHeight > $('v3s').offsetHeight + 1) bad.push('long text: ' + $('v3s').textContent); if (view.offsetHeight !== h) bad.push(`${k} ${i + 1}: the window shifts`);
      }
      if (most !== crew[k]) bad.push(`${k}: ${most} people`);
    }
    if (list.at(-1) !== 'steep') { $('v3p').value = 'steep'; $('v3p').dispatchEvent(new Event('change')); await till(() => q.film === 'steep' && q.tale === '1'); }
    $('v3g').click(); if (!await till(() => !q.tale && q.year === year)) bad.push(`back at ${q.year} instead of ${year}`); if ($('v3c').hidden) bad.push('broken');
    if (new Set([...document.querySelectorAll('.v3 .views button')].map(b => Math.round(b.getBoundingClientRect().top))).size > 2) bad.push('buttons in more than two rows');
    return bad;
  }, list, CREW, HEAVE);
  say(!r.length, `the granite ${width}: ${list.join(', ')}`, r.join(' | ')); clean(p, 'the granite'); await p.close();
};
const plans = async part => {
  const p = await chrome.page({width: 500, height: 600}); await p.open(site.url + 'simulations/');
  const n = await p.run(async part => {
    const w = ms => new Promise(ok => setTimeout(ok, ms)), out = [], $ = i => document.getElementById(i), keys = [...new Set([...document.querySelectorAll('article [data-v3]')].map(b => b.dataset.v3))];
    if (keys.length !== 12) return [['12 plans expected', false, keys.length]];
    for (const k of keys.slice(part * 4, part * 4 + 4)) {
      document.querySelector(`article [data-v3=${k}]`).click();
      for (let i = 0; i < 100 && (!window.THREE || $('v3m').textContent); i++) await w(100);
      const y = $('v3n').textContent; let grew = false; for (let i = 0; i < 80 && !(grew = y !== $('v3n').textContent); i++) await w(100);
      out.push([k, $('v3d').open && /^Year/.test(y) && grew, y]); $('v3x').click();
    }
    return out;
  }, part);
  for (const q of n) say(q[1], `plan ${q[0]} grows in 3D`, q[2]);
  clean(p, 'plans in 3D'); await p.close();
};
const map = async (width, height, touch) => {
  const p = await chrome.page({width, height, touch}), what = `map ${width}x${height}`; await p.open(site.url + 'map/');
  say(await p.until(ready), what + ': loads');
  const r = await p.run(async () => {
    const w = ms => new Promise(ok => setTimeout(ok, ms)), till = async f => { for (let i = 0; i < 100; i++) { if (f()) return true; await w(100); } return false; }, $ = q => document.querySelector(q), o = {}, pins = () => [...document.querySelectorAll('.pin')].filter(e => e.style.visibility === 'visible').map(e => e.textContent);
    o.names = await till(() => ['Khufu', 'Khafre', 'Menkaure', 'Sphinx'].every(n => pins().includes(n))); o.first = pins().join();
    const covered = () => { $('#p3v').scrollIntoView(); return [...document.querySelectorAll('#p3v button:not(.pin),#p3v input')].filter(b => { const r = b.getBoundingClientRect(); if (!r.width || r.y < 0 || r.bottom > innerHeight) return false; const e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return e && e !== b && !b.contains(e) && !e.contains(b); }).map(b => { const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return (b.id || b.dataset.k || b.textContent) + ' by ' + (e.id || e.className || e.tagName); }); };
    const cov = [], seen = q => $(q).getBoundingClientRect().width > 0, opt = q => { if (seen('#p3j')) { if (seen(q)) o.menu = false; if (!$('#p3f').hidden) $('#p3j').click(); $('#p3j').click(); cov.push(...covered()); if (!seen(q)) o.menu = false; } $(q).click(); if (seen('#p3j') && seen(q)) o.menu = false; };
    o.menu = seen('#p3j') && !seen('#p3i') && !$('#p3w'); opt('#p3i'); o.menu = o.menu && $('#p3i').getAttribute('aria-pressed') === 'true'; opt('#p3i'); opt('#p3u'); o.under = await till(() => ['Osiris Shaft', 'Grave shafts', 'Tomb of Hetepheres', 'Rooms of Khentkaus'].some(n => pins().includes(n))); o.below = pins().join(); opt('#p3u');
    opt('#p3s'); await w(200); cov.push(...covered()); const t = $('#p3z').textContent; $('#p3y').click(); o.sun = await till(() => t !== $('#p3z').textContent);
    opt('#p3q'); await w(200); await w(800); cov.push(...covered()); $('#p3fl').click(); $('#p3fg').click(); await w(300);
    $('[data-go="0"]').click(); await till(() => $('[data-stand]')); $('[data-stand]').click(); await w(300); cov.push(...covered());
    const a = $('#p3t').textContent, n = $('#p3n').style.transform; $('#p3c').dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowLeft', bubbles: true})); o.turn = await till(() => n !== $('#p3n').style.transform); $('#p3c').dispatchEvent(new KeyboardEvent('keyup', {key: 'ArrowLeft', bubbles: true}));
    o.stand = /standing on the ground/.test(a) && document.activeElement.id === 'p3c';
    const north = async () => { $('#p3r').click(); return till(() => { const a = parseFloat($('#p3n').style.transform.slice(7)); return Math.abs(Math.sin(a / 2)) < .01; }); }; o.north = await north(); $('#p3d').click(); await w(600); $('[data-vw="nile"]').click(); const away = await till(() => Math.abs(Math.sin(parseFloat($('#p3n').style.transform.slice(7)) / 2)) > .5); o.north = o.north && away && await north();
    const top = () => $('#p3v').getBoundingClientRect().top + scrollY, y0 = top(); $('[data-era="1"]').click(); await w(1500); o.still = Math.abs(top() - y0) < 1; o.today = /today/i.test($('#p3e span:not(.off)').textContent) && $('#p3q').hidden; o.covered = cov;
    // on foot: hidden names behind a building, and switching the time keeps the place; then the tour
    $('[data-go="11"]').click(); await till(() => $('[data-stand="11"]')); $('[data-stand="11"]').click(); await till(() => pins().length); $('[data-era="0"]').click();
    o.behind = await till(() => pins().includes('Khafre’s valley temple') && !pins().includes('Quarry') && !pins().includes('Khafre')); o.stay = $('#p3v').classList.contains('walk') && /valley temple/.test($('#p3t').textContent);
    $('#p3j').click(); $('#p3tr').click(); const card = $('.p3tour'), shown = () => { const a = card.getBoundingClientRect(), b = $('#p3v').getBoundingClientRect(); return a.height > 0 && a.top > b.top && a.bottom < b.bottom && a.left >= b.left && a.right <= b.right; }; o.tour = /^1 of 11/.test(card.textContent) && shown() && !$('#p3v').classList.contains('walk'); for (const n of [2, 3, 4, 5, 6, 7, 8, 9, 10, 11]) { $('.p3tour .on').click(); o.tour = o.tour && card.textContent.startsWith(n + ' of 11') && shown() && !!$('.p3in') === [5, 7, 8, 10, 11].includes(n) && !!$('.sidev') === [5, 7, 8, 10, 11].includes(n); if ([5, 7, 8, 10, 11].includes(n)) o.tour = o.tour && await till(() => $('.p3in').dataset.u > 0); } $('.p3tour .on').click(); await w(50); o.tour = o.tour && card.hidden && !$('.p3in') && !$('.sidev');
    // the crowd exists only in Today and is gone again afterwards
    o.people = $('#p3b').hidden; $('[data-era="1"]').click(); await w(300); o.people = o.people && !$('#p3b').hidden; $('#p3b').click(); o.people = o.people && $('#p3b').ariaPressed === 'true' && /true size/.test($('#p3t').textContent); await w(300); $('#p3o2').click(); o.people = o.people && $('#p3o2').ariaPressed === 'true' && /modern/.test($('#p3t').textContent) && $('#p3b').ariaPressed === 'true'; await w(300); $('[data-era="0"]').click(); o.people = o.people && $('#p3o2').hidden && $('#p3o2').ariaPressed === 'false' && $('#p3b').hidden && $('#p3b').ariaPressed === 'false';
    return o;
  });
  say(r.names && r.menu && r.north && r.still && r.under && r.sun && r.stand && r.turn && r.today && !r.covered.length, what + ': names, underground, sun, standing, compass, today', JSON.stringify(r)); say(r.behind && r.stay && r.tour && r.people, what + ': names behind buildings, same place then and now, tour inside, tourists', JSON.stringify(r)); clean(p, what); await p.close();
};
// flying freely, on the map and in a film: the same keys, buttons and way out
const flying = async (film, width, height, touch) => {
  const p = await chrome.page({width, height, touch}), what = `flying ${film ? 'in a film' : 'on the map'} ${width}`, C = film ? 'v3c' : 'p3c', B = film ? 'v3a' : 'p3a', bad = [];
  await p.open(site.url + (film ? 'simulations/' : 'map/'));
  if (film) await p.run(() => document.querySelector('[data-v3]').click());
  await p.until(film ? () => !!document.getElementById('v3c').dataset.year : ready, 40000);
  if (film) await p.run(() => document.getElementById('v3b').click());
  const eye = () => p.run(c => document.getElementById(c).dataset.eye?.split(',').map(Number), C), size = () => p.run(f => f ? document.querySelector('.v3 .view').offsetHeight : document.querySelector('.p3wrap').offsetHeight, film);
  const rest = async () => { let b; for (let i = 0; i < 200; i++) { await wait(60); b = await eye(); if (!b || !b[4]) break; } return b; };
  // hold a key until the view has clearly moved; slow computers draw few pictures a second
  const hold = (key, code, done) => p.key(key, code, async () => { for (let i = 0; i < 400; i++) { await wait(60); const b = await eye(); if (b?.[4] && done(b)) return; } });
  const h = await size(); await p.run(b => document.getElementById(b).click(), B); await wait(300);
  let a = await rest(); if (!a) bad.push('does not start');
  const up = film ? 1 : 2, step = async (name, key, code, ok) => { await hold(key, code, b => ok(a, b)); const b = await rest(); if (!ok(a, b)) bad.push(`${name}: ${a} to ${b}`); a = b; };
  const level = (a, b) => Math.hypot(...[0, 1, 2].filter(i => i !== up).map(i => b[i] - a[i]));
  if (a) {
    await step('forward', 'ArrowUp', 'ArrowUp', (a, b) => level(a, b) > 5 && b[3] === a[3]);
    await step('forward on a French keyboard', 'z', 'KeyW', (a, b) => level(a, b) > 5);
    // the help names the letters of the keyboard in use
    if (!touch) { const help = () => p.run(f => (f ? document.getElementById('v3u') : document.querySelector('#p3t [data-keys]')).textContent, film), t = await help(); if (!/Z Q S D or .* A goes down/.test(t)) bad.push('help for a French keyboard: ' + t); }
    await step('back', 's', 'KeyS', (a, b) => level(a, b) > 5);
    await step('sideways', 'd', 'KeyD', (a, b) => level(a, b) > 5 && b[3] === a[3] && Math.abs(b[up] - a[up]) < .1);
    await step('up', 'e', 'KeyE', (a, b) => b[up] > a[up] + 5 && level(a, b) < .1);
    await step('down', 'q', 'KeyQ', (a, b) => b[up] < a[up] - 5);
    await step('turn', 'ArrowLeft', 'ArrowLeft', (a, b) => b[3] > a[3] + .1 && level(a, b) < .1);
    { let was = a[up], same = 0; await hold('q', 'KeyQ', b => { same = b[up] === was ? same + 1 : 0; was = b[up]; return same > 100; }); } a = await rest(); const low = a[up]; if (film ? Math.abs(low - 1.6) > .1 : low < -45 || low > 60) bad.push('goes through the ground: ' + low);
    // the buttons, on top of everything else
    const covered = await p.run(f => { if (!f) document.getElementById('p3v').scrollIntoView(); return [...document.querySelectorAll((f ? '#v3pad' : '#p3pad') + ' button')].filter(b => { const r = b.getBoundingClientRect(); return r.width < 44 || r.height < 44 || !b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }).map(b => b.dataset.k); }, film);
    if (covered.length) bad.push('buttons covered: ' + covered);
    await p.run(f => document.querySelector((f ? '#v3pad' : '#p3pad') + ' [data-k=u]').click(), film); for (let i = 0; i < 60 && !((await eye())?.[up] > low + 2); i++) await wait(60); const b = await rest(); if (!(b[up] > low + 2)) bad.push('the button Up does nothing');
    if (!film) { await p.run(() => document.querySelector('[data-era="1"]').click()); await wait(600); const c = await rest(); if (!c || level(b, c) > 1) bad.push('switching the time moves you'); }
  }
  if (await size() !== h) bad.push('the page shifts');
  await p.run(c => document.getElementById(c).focus(), C); await p.key('Escape', 'Escape'); await wait(300);
  if (await eye() || film && !await p.run(() => document.getElementById('v3d').open)) bad.push('Escape does not go back to the normal view');
  say(!bad.length, what, bad.join(' | ')); clean(p, what); await p.close();
};
const broken = async () => {
  const p = await chrome.page({block: ['*three-r128*']}); await p.open(site.url + 'map/'); await wait(800);
  say(await p.run(() => /did not load/.test(document.getElementById('p3m').textContent) && document.querySelector('.p3top2').inert), 'map without the 3D file: says so, buttons off'); await p.close();
};
try {
  if (part(1)) say(!wrong.length, `${count} drawn sizes and places agree with the published ones`, wrong.join(' | '));
  // links from the discoveries section fly to the right place on the map
  const see = async (id, name, now) => {
    const p = await chrome.page({width: 390, height: 844, touch: true}); await p.open(site.url + 'map/#' + id);
    let ok = false; for (let i = 0; i < 80 && !ok; i++) { await new Promise(r => setTimeout(r, 250)); ok = await p.run(n => [...document.querySelectorAll('#p3v .pin')].some(b => b.textContent === n && b.style.visibility === 'visible'), name); }
    say(ok && await p.run(v => document.querySelector('[data-era="1"]').getAttribute('aria-pressed') === String(v), now), 'map link ' + id); clean(p, 'map link ' + id); await p.close();
  };
  if (part(1)) await Promise.all([see('see-void', 'Big Void', true), see('see-gaps', 'Menkaure’s gaps', true), see('see-temple', 'Menkaure’s valley temple', false), see('see-nile', 'Arm of the Nile', false), ...PAGES.flatMap(q => [[q, 360, false], [q, 1200, false], [q, 1200, true]]).map(a => layout(...a)), links(), quiz(360), quiz(1200), ...PAGES.map(noScript), home(), broken(), old(), ...PAGES.map(q => menu(q, 360)), menu('', 1200)]);
  if (part(2)) await Promise.all([pulling(360), pulling(1200), heights(390), heights(1200), sliders(), half(390, true), half(1200, false), rows(390), rows(1200), keys(390, ''), keys(1200, ''), films(0), films(1), plans(0), plans(1), plans(2)]);
  if (part(4)) await Promise.all([granite(1100, 800, ['steep', 'rubble', 'leaning', 'ledge']), granite(1100, 800, ['two', 'channel', 'outside', 'roads']), granite(360, 740, ['edge', 'riders', 'inside', 'hide'])]);
  if (part(3)) { await Promise.all([ramp(), map(1200, 900, false), map(390, 800, true), map(360, 640, true)]); await Promise.all([tiles(), walk(1200, 900), walk(360, 740)]); }
  if (part(5)) await Promise.all([flying(false, 1200, 900, false), flying(false, 360, 740, true), flying(true, 1000, 800, false), flying(true, 360, 740, true)]);
} catch (e) { bad++; console.log('FAIL', e.message); }
site.stop(); chrome.stop();
console.log(bad ? `${bad} problems` : `All ${good} checks passed${only ? ` in part ${only} of 5` : ''}`);
process.exit(bad ? 1 : 0);
