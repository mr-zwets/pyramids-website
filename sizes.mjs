// Measures what the 3D models and drawings really draw, and compares it with published sizes: node sizes.mjs
// Why: our quarry was once 235 m long instead of about 400, and 100 m too far east. Every text was right, so nobody saw it.
import {join} from 'node:path';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';

const src = await readFile(join(import.meta.dirname, 'source.html'), 'utf8');
const cut = (from, to) => { const i = src.indexOf(from), j = src.indexOf(to, i); if (i < 0 || j < 0) throw new Error('sizes.mjs cannot find: ' + from); return src.slice(i, j); };
const run = (code, out) => new Function(`${code};return ${out}`)();
const span = a => Math.max(...a) - Math.min(...a), mid = a => (Math.max(...a) + Math.min(...a)) / 2;

const shared = cut('//@part land', '//@end'), land = run('let now=false;' + shared + cut('const KP=[[0,0,115.2', 'let now=false,under=false'), '{gb,gh,pit,KP,shore}');
// the road of the granite in the films, from the water to the plateau
const THREE = createRequire(import.meta.url)('./static/assets/three-r128.min.js');
const trunk = new Function('THREE', shared + cut('const SITE=', 'const harbour=o=>{') + 'return trunk')(THREE);
const roads = [trunk(true), trunk(false)], steep = Math.max(...roads.flatMap(t => t.slice(1).map((q, i) => (q.y - t[i].y) / (q.s - t[i].s)))) * 100;
const quay = roads[0].find(q => q.s >= 7.9);
const crew = Math.max(...[...src.matchAll(/about (\d+) people pull 60 tonnes/g)].map(m => +m[1]));
const places = run('const valleyE=360,valleyN=-491;' + cut('PL=[', '\nconst KP=[').replace(/;\s*$/, '').replace(/^/, 'const '), 'Object.fromEntries(PL.map(q=>[q[0],q]))');
const deep = []; for (let e = -200; e <= 260; e += 2) for (let n = -860; n <= -340; n += 2) { const d = land.pit(e, n, land.gb(e, n)); if (d > 1) deep.push([e, n, d]); }
const row = deep.filter(q => q[1] === -500).map(q => q[0]), ns = deep.map(q => q[1]);
const film = run(cut('const rimQ=', 'const quarry='), 'rimQ');
const flat = run('', cut('+poly([[-113,', "'light-dark(#d5ae78").replace('+poly(', '').replace(/,\s*$/, ''));
const pits = [...src.matchAll(/\bboat\(([^;]*?)\);?/g)].map(m => m[1].split(',').map(Number)).filter(q => q.length > 3 && !q.slice(0, 4).some(isNaN));
const small = run('', cut('of [[142,-125', '){').slice(3));
const walk = run('const rad=Math.PI/180,sin=Math.sin,cos=Math.cos;' + cut('const a = 26*rad', 'const z = s =>'), '{rise:g/rad,gallery:step-gallery,ante:exit-ante}');
const [khufu, khafre, menkaure] = land.KP;

// [what, drawn, published, how far it may be off, where the published size comes from]
const petrie = 'Petrie 1883', lehner = 'Lehner 1985; aeraweb.org/great-pyramid-quarry';
const rows = [
  ['Khufu: side', khufu[2] * 2, 230.36, .5, 'Dash 2015'], ['Khufu: height', khufu[3], 146.6, .5, petrie],
  ['Khafre: side', khafre[2] * 2, 215.25, .5, petrie], ['Khafre: height', khafre[3], 143.5, 1, petrie],
  ['Khafre: metres west of Khufu', -khafre[0], 334, 2, petrie], ['Khafre: metres south of Khufu', -khafre[1], 354, 2, petrie],
  ['Menkaure: side', menkaure[2] * 2, 105.5, 1, petrie], ['Menkaure: height', menkaure[3], 65.5, 1.5, petrie],
  ['Menkaure: metres west of Khufu', -menkaure[0], 574, 2, petrie], ['Menkaure: metres south of Khufu', -menkaure[1], 739, 2, petrie],
  ['Films: quay, metres from the edge of the water', land.shore(quay.x, -quay.z), 0, 6, 'the water of our 3D map'],
  ['Films: boat at the quay, metres out on the water', -land.shore(roads[0][0].x, -roads[0][0].z), 14, 4, 'half the width of the boat and more'],
  ['Films: landing, metres east of Khufu', quay.x, 440, 25, 'basin after Lehner 2020, p. 198-201'], ['Films: landing, metres south of Khufu', quay.z, 425, 25, 'basin after Lehner 2020, p. 198-201'],
  ['Films: start of the road above the water', roads[0][0].y + 46, 1, .5, 'our choice'], ['Films: steepest part of the road (%)', steep, 12, .5, 'the text says about 530 people'],
  ['Films: people on that slope', crew, Math.round(60000 * 9.81 * (.225 * Math.cos(Math.atan(.12)) + Math.sin(Math.atan(.12))) / 380), 10, 'rule of our simulator'],
  ['Quarry, 3D map: width', span(row), 230, 25, lehner], ['Quarry, 3D map: middle, east of Khufu', mid(row), 0, 15, lehner],
  ['Quarry, 3D map: north end', -Math.max(...ns), 390, 25, lehner], ['Quarry, 3D map: south end of the cut', -Math.min(...ns), 725, 45, lehner],
  ['Quarry, 3D map: label', places.Quarry[1], 0, 40, lehner],
  ['Quarry, film: width', span(film.map(q => q[0])), 230, 15, lehner], ['Quarry, film: length', span(film.map(q => q[1])), 400, 25, lehner],
  ['Quarry, film: middle, east of Khufu', mid(film.map(q => q[0])), 0, 15, lehner],
  ['Quarry, flat map: width', span(flat.map(q => q[0])), 230, 15, lehner], ['Quarry, flat map: middle, east of Khufu', mid(flat.map(q => q[0])), 0, 15, lehner],
  ['Sphinx: metres east of Khufu', places.Sphinx[1], 322, 15, 'Lehner survey'], ['Sphinx: metres south of Khufu', -places.Sphinx[2], 433, 10, 'Lehner survey'],
  ['Tomb of Khentkaus: metres east of Khufu', places['Tomb of Khentkaus'][1], 115, 15, 'AERA map'],
  ['Khufu’s eastern boat pits: length', Math.max(...pits.map(q => q[2])), 54, 2, 'survey of the boat pits'],
  ['Pyramid G1-d: side', small[0][2] * 2, 21.75, .5, 'Wikipedia, Pyramid G1-d'], ['Pyramid G1-d: height', small[0][3], 13.8, .5, 'Wikipedia, Pyramid G1-d'],
  ['Menkaure’s two step pyramids: side', +src.match(/let a=([\d.]+),low=0/)[1] * 2, 31.24, .2, 'Wikipedia, Pyramid G3-b'], ['Menkaure’s two step pyramids: height', +src.match(/:\[5\.3,10\.6,15\.9,([\d.]+)\]/)[1], 21.2, .3, 'Wikipedia, Pyramid G3-c'],
  ['Pyramid G2-a: side', small[1][2] * 2, 20.4, 1, 'AERA plan'], ['Pyramid G2-a: metres south of Khufu', -small[1][1], 498, 4, 'AERA plan'],
  ['Flood water in 2500 BC, metres below Khufu’s base', -(+src.match(/waterH=(-[\d.]+)/)[1]), 46, .6, 'Lehner 2020'],
  ['Walk: Grand Gallery length', walk.gallery, 46.7, .5, petrie], ['Walk: Grand Gallery slope', walk.rise, 26.3, .3, petrie], ['Walk: room with the slabs', walk.ante, 2.95, .05, petrie],
];
export const wrong = rows.filter(([, a, b, d]) => !(Math.abs(a - b) <= d)).map(([w, a, b, d, s]) => `${w}: drawn ${+a.toFixed(1)}, published ${b} (${s}), allowed ${d} off`);
export const count = rows.length;
if (process.argv[1] === import.meta.filename) {
  for (const [w, a, b, d, s] of rows) console.log(`${Math.abs(a - b) <= d ? 'ok  ' : 'BAD '} ${w}: ${+a.toFixed(1)} (published ${b}, ${s})`);
  process.exit(wrong.length ? 1 : 0);
}
