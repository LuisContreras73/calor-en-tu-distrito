'use strict';
/* ¿Cuánto más calor hace en tu distrito que cuando naciste?  —  pieza personal, 1891 distritos del Perú */
const O0 = 1981, O1 = 2020, P1 = 2100, HOY = 2026, BASE1 = 2010;
const $ = (s) => document.querySelector(s);
const MOV = !matchMedia('(prefers-reduced-motion: reduce)').matches;
const fmt = (v, d = 0) => Number(v).toLocaleString('es', { maximumFractionDigits: d, minimumFractionDigits: d });
const quitar = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const B36 = '0123456789abcdefghijklmnopqrstuvwxyz';
const dec = (s, n = 2) => { const o = []; for (let i = 0; i < s.length; i += n) { let v = 0; for (let k = 0; k < n; k++) v = v * 36 + B36.indexOf(s[i + k]); o.push(v); } return o; };
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];
const MES3 = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic'];
const NINO = new Set([1982, 1983, 1997, 1998, 2015, 2016, 2017]);
const DECS = ['1981–1990', '1991–2000', '2001–2010', '2011–2020', '2031–2040', '2051–2060', '2071–2080', '2091–2100'];
const UMB = [45, 60, 90, 135, 200, 280];          // clases del mapa y de generaciones (veces al año)
const DIA0 = Date.UTC(1981, 0, 1);
const idxDia = (y) => Math.round((Date.UTC(y, 0, 1) - DIA0) / 864e5);
const fechaDe = (i) => new Date(DIA0 + i * 864e5);
const fechaTxt = (i) => { const d = fechaDe(i); return `${d.getUTCDate()} de ${MESES[d.getUTCMonth()]} de ${d.getUTCFullYear()}`; };
const TABLET = matchMedia('(pointer: coarse) and (min-width: 700px)').matches;   // letra más grande en tablet
const css = (n) => getComputedStyle(document.body).getPropertyValue(n).trim();
const oscuro = () => matchMedia('(prefers-color-scheme: dark)').matches && document.documentElement.dataset.theme !== 'light' || document.documentElement.dataset.theme === 'dark';
const pal = { noc: 'noches', dia: 'días' };
const sing = { noc: 'noche', dia: 'día' };
const unas = () => (S.v === 'noc' ? 'unas' : 'unos'), las = () => (S.v === 'noc' ? 'las' : 'los');

const S = { I: null, porU: new Map(), cache: new Map(), u: '150132', b: 1990, v: 'noc', esc: 'ssp245', paso: 0, dec: 3, zoom: 'dep', geo: null };
const F = { anio: false, lugar: false, bajo: false };   // lo que ya escribió la persona (si falta algo, abajo se ve un ejemplo)

/* ------------------------------------------------------------------ datos */
async function cargarIndice() {
  const r = await fetch('datos/indice.json');
  S.I = await r.json();
  S.I.dist.forEach((d) => { d.k = quitar(`${d.n} ${d.p} ${d.d}`); d.kn = quitar(d.n); S.porU.set(d.u, d); });
  $('#mMod').textContent = S.I.meta.modelos.length;
}
async function detalle(u) {
  const cod = u.slice(0, 4);
  if (!S.cache.has(cod)) S.cache.set(cod, fetch(`datos/prov/${cod}.json`).then((r) => r.json()));
  const lst = await S.cache.get(cod);
  const x = lst.find((d) => d.u === u);
  const out = {};
  for (const v of ['noc', 'dia']) {
    const z = x[v];
    const bin = atob(z.bits); const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const n = S.I.meta.n_dias;
    const cal = new Uint8Array(n);
    for (let i = 0; i < n; i++) cal[i] = (bytes[i >> 3] >> (7 - (i & 7))) & 1;
    const racha = new Uint16Array(n);                    // largo de la racha a la que pertenece cada día
    for (let i = 0; i < n;) { if (!cal[i]) { i++; continue; } let j = i; while (j < n && cal[j]) j++; racha.fill(j - i, i, j); i = j; }
    const mod = {}; for (const e of ['ssp245', 'ssp585']) mod[e] = z.mod[e].map((s) => dec(s));
    out[v] = { obs: dec(z.a), cal, racha, mod, u: z.u, um: z.um, mh: z.mh };
  }
  return out;
}

/* ------------------------------------------------------------------ utilidades de cálculo */
const media = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const mediana = (a) => { const b = [...a].sort((x, y) => x - y); const m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
const obsEn = (D, y0, y1) => media(D.obs.slice(y0 - O0, y1 - O0 + 1));
const modEn = (D, e, q, y) => D.mod[e][q][Math.max(0, Math.min(P1 - O0, y - O0))];
function rachas(D, desde) {                               // olas y racha más larga que terminan después de «desde»
  const n = D.cal.length; let olas = 0, mejor = null;
  for (let i = 0; i < n;) {
    if (!D.cal[i]) { i++; continue; }
    const L = D.racha[i];
    if (i + L - 1 >= desde) { if (L >= 3 && i >= desde) olas++; if (!mejor || L > mejor.L) mejor = { i, L }; }
    i += L;
  }
  return { olas, mejor };
}
// Rampas de 7 clases validadas (OKLCH: luminosidad monótona, salto >= 0,06, un solo tono, extremo claro >= 2:1).
// La clase 0 («≈ lo normal», menos de 45 al año) es gris neutro: solo se colorea lo que se aleja de lo normal.
const RAMPAS = {
  claro: { noc: ['#E1DCD2', '#C0A2ED', '#A980E2', '#8E58D4', '#7233BB', '#50218C', '#2F165A'],
           dia: ['#E1DCD2', '#EBA059', '#E18337', '#CF5C0B', '#AD3A00', '#84230D', '#54140D'] },
  oscuro: { noc: ['#3A3F45', '#584083', '#7750B1', '#9765D6', '#B384E9', '#CFABF6', '#E9D4FD'],
            dia: ['#3A3F45', '#85311B', '#AD4216', '#CE5D1A', '#E48135', '#F4AD67', '#FBD8AB'] },
};
const clases = (v) => RAMPAS[oscuro() ? 'oscuro' : 'claro'][v];
const colorDe = (cls, x) => x == null ? null : cls[d3.bisectRight(UMB, x)];

/* ------------------------------------------------------------------ selección */
let D = null, DIST = null;
async function elegir(u, b, { scroll = false } = {}) {
  const d = S.porU.get(u); if (!d) return;
  S.u = u; S.b = Math.max(1930, Math.min(2025, b | 0));
  DIST = d; D = await detalle(u);
  if (document.activeElement !== $('#q')) $('#q').value = F.lugar ? d.n : '';
  if (document.activeElement !== $('#anio')) $('#anio').value = F.anio ? S.b : '';
  guiar();
  history.replaceState(null, '', F.anio && F.lugar ? `#${u}-${S.b}-${S.v}` : location.pathname);
  pintarTodo();
  if (scroll) $('#relato').scrollIntoView({ behavior: MOV ? 'smooth' : 'auto' });
}
function pintarTodo() {
  document.body.dataset.v = S.v;
  document.querySelectorAll('#vSeg button').forEach((b) => b.setAttribute('aria-selected', b.dataset.v === S.v));
  prepararRelato(); relato();
  if (ESC_[R.a].k === 'graf') grafica(false, true);
  irEscena(R.a, false);
  generaciones(); textoMapa(); if (!mapaVisto && S.geo) bbActual = bbDep(); mapa();
}

/* ------------------------------------------------------------------ 1. el relato */
// Una sola escena que se transforma al bajar: el año en cuadritos → el calendario de tu vida → las barras
// → el futuro → tu año a los 80 en cuadritos → los 1891 distritos. Una idea por pantalla.
const ESCENAS = [
  { id: 'nacer', k: 'rej' }, { id: 'normal', k: 'rej' }, { id: 'hoy', k: 'rej' },
  { id: 'vida', k: 'cal' }, { id: 'racha', k: 'cal' },
  { id: 'barras', k: 'graf', p: 1 }, { id: 'tendencia', k: 'graf', p: 2 }, { id: 'modelos', k: 'graf', p: 3 }, { id: 'futuro', k: 'graf', p: 4 },
  { id: 'a80', k: 'rej' }, { id: 'alta', k: 'rej' },
  { id: 'enj0', k: 'enj', dec: 0 }, { id: 'enj1', k: 'enj', dec: 3 }, { id: 'enj2', k: 'enj', dec: 5 },
];
const ESC_ = Object.fromEntries(ESCENAS.map((e) => [e.id, e]));
const R = { de: null, a: 'nacer', t0: 0, dur: 0, k: 1, raf: 0, svgT: 0 };
let RL = null;   // lo que el relato necesita de la persona actual

function anio80() {
  let Y = S.b + 80, et = 'A tus 80', pie = `en ${Y}`;
  if (Y > P1) { Y = P1; et = 'En 2100'; pie = `tendrás ${P1 - S.b} años`; }
  else if (Y < 2040) { Y = 2050; et = 'En 2050'; pie = `tendrías ${2050 - S.b} años`; }
  return { Y, et, pie };
}
function tipico(Z, y0, y1) {    // el año cuyo conteo queda más cerca del promedio del periodo (el más reciente si empatan)
  const m = obsEn(Z, y0, y1); let best = y1;
  for (let y = y1; y >= y0; y--) if (Math.abs(Z.obs[y - O0] - m) < Math.abs(Z.obs[best - O0] - m)) best = y;
  return best;
}
function prepararRelato() {
  const Z = D[S.v], b = S.b;
  const enRango = b >= O0 && b <= O1;
  const yNac = enRango ? b : b < O0 ? tipico(Z, O0, 1990) : tipico(Z, O0, BASE1);
  const y0 = enRango ? b : O0;
  const yHoy = tipico(Z, Math.max(2011, y0), O1);
  const { olas, mejor } = rachas(Z, idxDia(y0));
  let total = 0; for (let i = idxDia(y0); i < idxDia(O1 + 1); i++) total += Z.cal[i];
  const A = anio80();
  RL = {
    Z, b, yNac, y0, yHoy, olas, mejor, total, A, modo: enRango ? 'real' : b < O0 ? 'antes' : 'despues',
    base: obsEn(Z, O0, BASE1), t1: obsEn(Z, 2011, O1),
    nNac: Z.obs[yNac - O0], nHoy: Z.obs[yHoy - O0],
    v80: Math.round(modEn(Z, 'ssp245', 1, A.Y)), lo: Math.round(modEn(Z, 'ssp245', 0, A.Y)), hi: Math.round(modEn(Z, 'ssp245', 2, A.Y)),
    v80h: Math.round(modEn(Z, 'ssp585', 1, A.Y)),
  };
}

/* palabras para personas: proporciones y fechas en vez de cifras sueltas */
const g = (fem, masc) => (S.v === 'noc' ? fem : masc);
const cuantas = (n) => (n === 1 ? `1 ${sing[S.v]}` : `${fmt(n)} ${pal[S.v]}`);
function veces(r) {
  if (r < 1.12) return 'casi lo mismo que';
  if (r < 1.4) return `un ${fmt(Math.round((r - 1) * 100 / 5) * 5)} % más que`;
  if (r < 1.75) return 'una vez y media';
  if (r < 2.4) return 'el doble de';
  if (r < 3.4) return 'el triple de';
  return `${fmt(r, 0)} veces`;
}
function deCada(n) {
  if (n >= 350) return g('casi todas', 'casi todos');
  const k = 365 / n;
  return k >= 1.8 ? `1 de cada ${fmt(Math.round(k))}` : `${fmt(Math.round(n / 365 * 10))} de cada 10`;
}
function hastaCuando(n) {
  if (n >= 358) return 'diciembre';
  const f = new Date(Date.UTC(2001, 0, Math.max(1, Math.round(n)))), d = f.getUTCDate();
  return `${d <= 10 ? 'inicios' : d <= 20 ? 'mediados' : 'fines'} de ${MESES[f.getUTCMonth()]}`;
}
function cuandoA80() {
  const A = RL.A;
  return A.et === 'A tus 80' ? `A tus 80 años, en ${A.Y}` : A.et === 'En 2100' ? `En 2100, cuando tengas ${P1 - S.b} años` : `En 2050, cuando tengas ${2050 - S.b} años`;
}

function textosEscenas() {
  const Z = RL.Z, p = pal[S.v], un1 = g('una noche', 'un día');
  const mesU = MESES[new Date(Date.UTC(2001, 0, 1 + Z.um)).getUTCMonth()];
  const T = {};
  const nac = RL.modo === 'real' ? `<span class="kick">${S.b}</span>Naciste en ${S.b} en ${DIST.n}. Este es tu primer año: ${idxDia(S.b + 1) - idxDia(S.b)} ${p}, ${g('una', 'uno')} por cuadrito. Cada fila es un mes.`
    : RL.modo === 'antes' ? `<span class="kick">${S.b}</span>Naciste en ${S.b}. Los registros del clima empiezan en 1981, cuando tenías ${O0 - S.b} años. Este es ${RL.yNac}, un año típico de esa década en ${DIST.n}: ${g('una noche', 'un día')} por cuadrito, una fila por mes.`
    : `<span class="kick">${S.b}</span>Naciste en ${S.b}; los registros llegan hasta 2020. Así era un año normal en ${DIST.n} antes de ti: ${RL.yNac}, ${g('una noche', 'un día')} por cuadrito, una fila por mes.`;
  T.nacer = nac + `<span class="t-chico">Baja despacio: la escena cambia contigo ↓</span>`;
  const r0 = RL.nNac / RL.base, ninoN = NINO.has(RL.yNac);
  T.normal = `En ${RL.yNac}, <em>${cuantas(RL.nNac)}</em> ${RL.nNac === 1 ? 'fue' : 'fueron'} de calor intenso: aquí, ${un1} de ${mesU} cuenta si la sensación térmica ${S.v === 'noc' ? 'no baja de' : 'pasa de'} ${fmt(Z.u, 1)} °C. `
    + (r0 > 1.5 ? `Fue un año fuera de lo común${ninoN ? ', con El Niño' : ''}: lo normal eran unas ${fmt(RL.base)}.` : r0 < .6 ? `Fue un año fresco: lo normal eran unas ${fmt(RL.base)}.` : `Eso era lo normal: unas ${fmt(RL.base)} al año, ${deCada(RL.base)}.`)
    + `<span class="t-chico">Los cuadritos más fuertes son olas: tres o más seguid${g('as', 'os')}.</span>`;
  const edadHoy = RL.yHoy - S.b, rr = RL.t1 / RL.base;
  T.hoy = `Ahora salta a ${RL.yHoy}${edadHoy > 0 ? `, cuando tenías ${edadHoy} años` : ''}: <em>${cuantas(RL.nHoy)}</em>. `
    + (rr < 1.12 ? `En ${DIST.n} casi no cambió: entre 2011 y 2020 el promedio fue ${fmt(RL.t1)}.` : `Fue un año típico de la última década: entre 2011 y 2020 el promedio fue ${fmt(RL.t1)}, <em>${veces(rr)} lo normal</em>.`)
    + `<span class="t-chico">Los puntos marcan ${las()} ${p} calurosas de ${RL.yNac}, para comparar.</span>`;
  T.vida = `Junta todos ${RL.modo === 'real' ? 'tus años' : 'los años con datos'}: cada fila es uno, de ${RL.y0} a 2020. Suman <em>${fmt(RL.total)} ${p} de calor intenso</em> y ${fmt(RL.olas)} olas.`
    + `<span class="t-chico">A la derecha, el total de cada año. Los años de El Niño saltan a la vista.</span>`;
  if (RL.mejor) {
    const L = RL.mejor.L, ini = fechaDe(RL.mejor.i).getUTCFullYear(), meses = Math.floor(L / 30);
    T.racha = `La racha más larga empezó el ${fechaTxt(RL.mejor.i)}: <em>${fmt(L)} ${p} seguid${g('as', 'os')}</em> de calor intenso`
      + (meses >= 1 ? `, más de ${meses === 1 ? 'un mes' : `${meses} meses`} sin ${g('una noche fresca', 'un día fresco')}` : '') + `${NINO.has(ini) || NINO.has(ini + 1) ? '. Fue con El Niño' : ''}.`;
  } else T.racha = `En estos años no hubo rachas: ${p} de calor intenso sueltas.`;
  const picos = Z.obs.map((n, i) => ({ y: O0 + i, n })).sort((a, b) => b.n - a.n).slice(0, 2).sort((a, b) => a.y - b.y);
  const ni = picos.filter((q) => NINO.has(q.y));
  T.barras = `Ahora cuenta cuántas tuvo cada año y ponlas en fila. ${picos.map((q) => `${q.y} tuvo ${fmt(q.n)}`).join(' y ')}${ni.length ? `: ${ni.length > 1 ? 'los dos con' : 'con'} El Niño` : ''}.`
    + (S.b > O0 && S.b <= O1 ? `<span class="t-chico">En gris, los años antes de que nacieras.</span>` : '');
  const tr = DIST[S.v].t, pv = DIST[S.v].pv;
  T.tendencia = tr <= 0 ? `La línea recta es la tendencia de 1981 a 2020, y aquí no sube. El calor en ${DIST.n} ha ido y venido con El Niño.`
    : pv < .05 ? `La línea recta es la tendencia: <em>${fmt(tr, 1)} ${p} más cada diez años</em>. No es casualidad: una subida así saldría por puro azar ${pv < .01 ? 'menos de 1 vez de cada 100' : `unas ${fmt(Math.max(1, Math.round(pv * 100)))} veces de cada 100`}.<span class="t-chico">Prueba de Mann-Kendall con preblanqueo, para que los años de El Niño seguidos no la inflen.</span>`
    : `La línea recta es la tendencia: ${fmt(tr, 1)} ${p} más cada diez años. Pero El Niño pesa tanto que todavía no se puede separar del azar.<span class="t-chico">Mann-Kendall con preblanqueo, p = ${fmt(pv, 2)}. Con más años de datos la respuesta podría cambiar.</span>`;
  const mh = Z.mh, nm = S.I.meta.modelos.length;
  T.modelos = `Para mirar adelante usamos ${nm} modelos del clima. Primero, una prueba: ¿reproducen el pasado? Para 2011–2020 dan ${fmt(mh)} al año; lo observado fue ${fmt(RL.t1)}. `
    + (mh > RL.t1 * 1.35 ? `Aquí se pasan: lee su futuro como un techo, no como una cifra exacta.` : mh < RL.t1 / 1.35 ? `Aquí se quedan cortos: el futuro podría ser más caluroso.` : `Coinciden bastante bien.`)
    + `<span class="t-chico">La banda es el rango del 80 % de los modelos; la línea, su mediana.</span>`;
  T.futuro = `Esto es lo que viene si el mundo reduce algo sus emisiones, pero no lo suficiente. Arriba, tu edad en cada año. ${cuandoA80()}: <em>${fmt(RL.v80)} al año</em>.`;
  T.a80 = `${cuandoA80()}, ${DIST.n} tendría <em>${fmt(RL.v80)} ${p} de calor intenso al año</em>. Es como si de enero a ${hastaCuando(RL.v80)} tod${g('as las noches', 'os los días')} fueran así, sin pausa. Lo normal eran ${fmt(RL.base)}.`
    + `<span class="t-chico">Para el futuro los modelos dicen cuántas, no en qué fechas: las ponemos en orden para que se vea cuánto es. Rango de los modelos: ${fmt(RL.lo)} a ${fmt(RL.hi)}.</span>`;
  const quedan = Math.max(0, 365 - RL.v80h);
  T.alta = `Y si las emisiones siguen subiendo, con cada vez más petróleo, gas y carbón: <em>${fmt(RL.v80h)}</em>. ${quedan > 5 ? `Quedarían ${fmt(quedan)} ${p} normales en todo el año.` : `Prácticamente tod${g('as', 'os')}.`}`
    + `<span class="t-chico">La diferencia entre ${fmt(RL.v80)} y ${fmt(RL.v80h)} es lo que todavía se puede decidir.</span>`;
  const E = estadEnj();
  T.enj0 = `Tu distrito no está solo. Cada punto es uno de los 1891 distritos del Perú; su tamaño, cuánta gente vive ahí. En 1981–1990 casi todos estaban cerca de lo normal.`;
  T.enj1 = `2011–2020: los puntos se corrieron a la derecha. ${fmt(E.nDoble)} distritos ya tenían el doble de lo normal o más, y ahí vivían <em>${fmt(E.pobDoble / 1e6, 1)} millones de personas</em>. ${DIST.n}: ${fmt(E.mio3)}, ${E.pct >= 50 ? `más que el ${fmt(E.pct)} % de los distritos` : 'menos que la mayoría de los distritos'}.`;
  T.enj2 = `2051–2060, con emisiones intermedias. Una persona promedio en el Perú tendría <em>${fmt(E.prom5)} ${p} de calor intenso al año</em>. ${DIST.n}: ${fmt(E.mio5)}.`
    + `<span class="t-chico">Más abajo puedes recorrer el mapa década por década.</span>`;
  return T;
}
function estadEnj() {
  const ds = S.I.dist, v = S.v;
  let nDoble = 0, pobDoble = 0, hab = 0, suma5 = 0;
  for (const d of ds) {
    const m = d[v].m, base = (m[0] + m[1] + m[2]) / 3;
    if (m[3] >= 2 * base) { nDoble++; pobDoble += d.h; }
    hab += d.h; suma5 += d.h * m[5];
  }
  const vals = ds.map((d) => d[v].m[3]).sort((a, b) => a - b), mio3 = DIST[v].m[3];
  return { nDoble, pobDoble, prom5: suma5 / hab, mio3, mio5: DIST[v].m[5], pct: Math.round(100 * d3.bisectLeft(vals, mio3) / vals.length) };
}

function relato() {
  const T = textosEscenas(), cont = $('#pasos');
  if (!cont.children.length) {
    ESCENAS.forEach((e) => { const d = document.createElement('div'); d.className = 'paso'; d.dataset.id = e.id; d.innerHTML = '<div class="tarjeta"></div>'; cont.appendChild(d); });
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) irEscena(e.target.dataset.id, true); }),
      { rootMargin: innerWidth >= 900 ? '-45% 0px -50% 0px' : '-68% 0px -30% 0px' });
    cont.querySelectorAll('.paso').forEach((d) => io.observe(d));
  }
  cont.querySelectorAll('.paso').forEach((d) => { d.querySelector('.tarjeta').innerHTML = T[d.dataset.id]; });
}
function marcarPaso() { document.querySelectorAll('.paso').forEach((d) => d.classList.toggle('activo', d.dataset.id === R.a)); }

function durEsc(de, a) {
  const A = ESC_[a], B = ESC_[de]; if (!B) return 900;
  if (A.k === 'rej' && B.k === 'rej') return a === 'alta' ? 1300 : 1700;
  if (A.k === 'rej' && B.k !== 'cal') return a === 'nacer' ? 1100 : 1900;
  if ((A.k === 'rej' && B.k === 'cal') || (A.k === 'cal' && B.k === 'rej')) return 1400;
  if ((a === 'barras' && B.k === 'cal') || (de === 'barras' && A.k === 'cal')) return 1200;
  if (A.k === 'enj') return 1200;
  return 800;
}
function irEscena(id, anim = true) {
  const a = ESC_[id]; if (!a || !D) return;
  const cambio = R.a !== id;
  if (cambio) { R.de = R.a; R.a = id; }
  marcarPaso();
  const de = ESC_[R.de];
  R.dur = !anim || !MOV || !cambio ? 0 : durEsc(R.de, id);
  R.t0 = performance.now(); R.k = R.dur ? 0 : 1;
  const svg = $('#svg'); clearTimeout(R.svgT);
  if (a.k === 'graf') {
    S.paso = a.p; const desdeCal = cambio && de && de.k === 'cal';
    grafica(anim && cambio && !desdeCal);
    if (desdeCal && R.dur) R.svgT = setTimeout(() => svg.classList.add('ver'), R.dur - 60); else svg.classList.add('ver');
  } else svg.classList.remove('ver');
  cabecera(a);
  $('#gTip').hidden = true;
  cancelAnimationFrame(R.raf);
  const loop = (t) => { R.k = R.dur ? Math.min(1, (t - R.t0) / R.dur) : 1; dibujar(); if (R.k < 1) R.raf = requestAnimationFrame(loop); };
  R.raf = requestAnimationFrame(loop);
}
function cabecera(a) {
  $('#gTit').textContent = `${DIST.n}: ${pal[S.v]} de calor intenso`;
  const chip = (col, t, ex = '') => `<span class="ley-chip"><i style="background:${col}${ex}"></i>${t}</span>`;
  const capa = $('#capa'); capa.hidden = a.k !== 'rej';
  if (a.k === 'rej') {
    const fut = a.id === 'a80' || a.id === 'alta';
    $('#gSub').textContent = fut ? `cada cuadrito, ${g('una noche', 'un día')} de un año a tus 80 · en orden, no por fecha` : `cada cuadrito es ${g('una noche', 'un día')} · una fila por mes`;
    $('#gLey').innerHTML = fut
      ? chip('var(--v)', 'emisiones intermedias') + (a.id === 'alta' ? chip('var(--alto-l)', 'además, con emisiones altas') : '') + chip('var(--rejilla)', g('noche normal', 'día normal'))
      : chip('var(--vc)', `${sing[S.v]} de calor intenso`) + chip('var(--v)', 'parte de una ola') + (a.id === 'hoy' ? `<span class="ley-chip"><i class="punto-ley"></i>${RL.yNac}</span>` : '');
  } else if (a.k === 'cal') {
    $('#gSub').textContent = `cada fila es un año, de ${RL.y0} a 2020 · cada punto, ${g('una noche', 'un día')}`;
    $('#gLey').innerHTML = chip('var(--vc)', `${sing[S.v]} de calor intenso`) + chip('var(--v)', 'parte de una ola') + chip('var(--tinta)', 'racha más larga') + '<span class="ley-chip">a la derecha: total del año</span>';
  } else if (a.k === 'enj') {
    $('#gSub').textContent = `${DECS[a.dec]}${a.dec >= 4 ? ' · mediana de los modelos, emisiones intermedias' : ' · observado'} · cada punto es un distrito; su tamaño, la población`;
    $('#gLey').innerHTML = leyendaClases(clases(S.v), pal[S.v]).replace('<br>', '') + '<span class="ley-chip"><i class="punto-ley tu"></i>tu distrito</span>';
  }
}

/* --- pintura del lienzo --- */
function lienzo() {
  const cv = $('#lienzo'), box = $('#esc'), W = box.clientWidth, H = box.clientHeight, dpr = window.devicePixelRatio || 1;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
  return { c, W, H };
}
function paleta() { return { v: css('--v'), vc: css('--vc'), t: css('--tinta'), r: css('--rejilla'), s: css('--tenue'), alto: css('--alto-l'), f: css('--fondo') }; }
function dibujar() {
  if (!D || !RL) return;
  const { c, W, H } = lienzo(); if (W < 50 || H < 50) return;
  const P = paleta(), a = ESC_[R.a], de = ESC_[R.de], e = d3.easeCubicInOut(R.k), k = R.k;
  c.font = `${TABLET ? 13 : 11}px Archivo, sans-serif`; c.textBaseline = 'middle';
  if (de && R.k < 1 || de && (de.k !== a.k)) {
    if (de.k === 'rej' && a.k === 'cal') return morphRejCal(c, W, H, P, e);
    if (de.k === 'cal' && a.k === 'rej' && R.a === 'hoy') return morphRejCal(c, W, H, P, 1 - e);
    if (de.k === 'cal' && R.a === 'barras') return morphBarras(c, W, H, P, e);
    if (R.de === 'barras' && a.k === 'cal') return morphBarras(c, W, H, P, 1 - e);
    if (de.k !== a.k && R.k < 1) { c.globalAlpha = 1 - e; pintar(c, W, H, P, de, 1, null); c.globalAlpha = 1; }
  }
  pintar(c, W, H, P, a, k, de, de && de.k !== a.k ? e : 1);
}
function pintar(c, W, H, P, esc, k, de, alfa = 1) {
  c.globalAlpha = alfa;
  if (esc.k === 'rej') pintarRej(c, W, H, P, esc.id, k, de);
  else if (esc.k === 'cal') pintarCal(c, W, H, P, esc.id === 'racha' ? (de && de.id === 'vida' ? d3.easeCubicInOut(k) : 1) : (de && de.id === 'racha' ? 1 - d3.easeCubicInOut(k) : 0), 1);
  else if (esc.k === 'enj') pintarEnj(c, W, H, P, esc, k, de);
  c.globalAlpha = 1;
}

// el año en cuadritos: 12 filas (meses) × 31 columnas
const cacheDias = new Map();
function diasDe(Y) {
  if (!cacheDias.has(Y)) {
    const o = []; const i0 = Y ? idxDia(Y) : 0, n = Y ? idxDia(Y + 1) - i0 : 365;
    for (let j = 0; j < n; j++) { const f = Y ? fechaDe(i0 + j) : new Date(Date.UTC(2001, 0, 1 + j)); o.push({ gi: Y ? i0 + j : -1, m: f.getUTCMonth(), d: f.getUTCDate() - 1 }); }
    cacheDias.set(Y, o);
  }
  return cacheDias.get(Y);
}
function geoRej(W, H) {
  const L = W < 500 ? 22 : 40, T = W < 500 ? 64 : 84;
  const s = Math.max(4, Math.min((W - L - 6) / 31, (H - T - 8) / 12, 30));
  const ox = L + Math.max(0, (W - L - 31 * s) / 2 - (W < 500 ? 0 : 20)), oy = T + Math.max(0, (H - T - 12 * s) / 2 - 10);
  return { s, ox, oy, gap: s > 9 ? 2 : 1 };
}
function colorDia(P, Z, gi) { return !Z.cal[gi] ? P.r : Z.racha[gi] >= 3 ? P.v : P.vc; }
function pintarRej(c, W, H, P, id, k, de) {
  const G = geoRej(W, H), Z = RL.Z, s = G.s, q = s - G.gap;
  const deId = de && de.k === 'rej' ? de.id : null, nuevo = !de || de.k !== 'rej';
  c.fillStyle = P.s; c.textAlign = 'right';
  for (let m = 0; m < 12; m++) c.fillText(W < 500 ? MES3[m][0].toUpperCase() : MES3[m], G.ox - 6, G.oy + m * s + q / 2);
  c.textAlign = 'left';
  let cuenta = 0, total = 0, etiqueta = '';
  if (id === 'a80' || id === 'alta') {
    const dias = diasDe(0), n1 = RL.v80, n2 = Math.max(RL.v80, RL.v80h);
    const rev1 = id === 'a80' ? (deId === 'alta' ? 1 : k) : 1, rev2 = id === 'alta' ? k : (deId === 'alta' ? 1 - k : 0);
    dias.forEach((di, j) => {
      let col = P.r;
      if (j < n1 * rev1) col = P.v; else if (j >= n1 && j < n1 + (n2 - n1) * rev2) col = P.alto;
      c.fillStyle = col; c.fillRect(G.ox + di.d * s, G.oy + di.m * s, q, q);
    });
    cuenta = id === 'alta' ? Math.round(n1 + (n2 - n1) * rev2) : Math.round(n1 * rev1);
    etiqueta = id === 'alta' ? `${pal[S.v]} al año con emisiones altas` : `${pal[S.v]} de calor intenso al año · ${RL.A.et.toLowerCase()}`;
  } else {
    const Y = id === 'hoy' ? RL.yHoy : RL.yNac, dias = diasDe(Y), n = dias.length;
    const prevY = deId === 'hoy' ? RL.yHoy : deId && deId !== 'nacer' && deId !== 'a80' && deId !== 'alta' ? RL.yNac : null;
    total = n;
    dias.forEach((di, j) => {
      const x = G.ox + di.d * s, y = G.oy + di.m * s;
      let a = 1;
      if (id === 'nacer' && nuevo) a = Math.max(0, Math.min(1, (k * 1.6 - j / n * .6)));
      let col = P.r;
      if (id !== 'nacer') {
        const ya = (id === 'normal' && deId === 'hoy') || (id === 'hoy' && deId === 'normal') ? j / n < k : j / n < k || deId === id || (!deId && !nuevo);
        if (Z.cal[di.gi] && (ya || R.k >= 1)) { col = colorDia(P, Z, di.gi); cuenta++; }
        else if (prevY && R.k < 1) { const pd = diasDe(prevY).find((o) => o.m === di.m && o.d === di.d); if (pd && Z.cal[pd.gi]) { c.globalAlpha = 1 - k; c.fillStyle = colorDia(P, Z, pd.gi); c.fillRect(x, y, q, q); c.globalAlpha = 1; } }
      }
      c.globalAlpha = a; c.fillStyle = col; c.fillRect(x, y, q, q); c.globalAlpha = 1;
      if (id === 'hoy') {   // puntos: el año en que naciste
        const pd = diasDe(RL.yNac).find((o) => o.m === di.m && o.d === di.d);
        if (pd && Z.cal[pd.gi]) { c.globalAlpha = deId === 'normal' ? k : 1; c.fillStyle = P.t; c.beginPath(); c.arc(x + q / 2, y + q / 2, Math.max(1.2, q * .17), 0, 7); c.fill(); c.globalAlpha = 1; }
      }
    });
    if (id === 'nacer') { cuenta = Math.round(total * Math.min(1, nuevo ? k * 1.3 : 1)); etiqueta = `${pal[S.v]} tuvo ${Y}`; }
    else etiqueta = `de ${total} ${pal[S.v]} de calor intenso en ${Y}`;
  }
  $('#cN').textContent = fmt(cuenta); $('#cL').textContent = etiqueta;
  S.rejGeo = { G, id };
}

// el calendario de tu vida: una fila por año
function geoCal(W, H) {
  const filas = O1 - RL.y0 + 1, L = 40, Rm = W < 500 ? 46 : 74, T = 22;
  const cw = (W - L - Rm) / 366, rh = Math.max(2.5, Math.min(16, (H - T - 6) / filas));
  return { L, Rm, T, cw, rh, filas, W, y0: RL.y0 };
}
function barCal(G, y, mx) { const n = RL.Z.obs[y - O0]; return [G.W - G.Rm + 6, G.T + (y - G.y0) * G.rh + 1, (G.Rm - 26) * n / Math.max(mx, 1), Math.max(1, G.rh - 3)]; }
function pintarCal(c, W, H, P, racha, alfaCeldas) {
  const G = geoCal(W, H), Z = RL.Z, m = RL.mejor;
  const mIni = m ? m.i : -1, mFin = m ? m.i + m.L : -1;
  c.globalAlpha = alfaCeldas;
  c.fillStyle = P.s;
  for (let mm = 0; mm < 12; mm++) { const doy = Math.round((Date.UTC(2001, mm, 1) - Date.UTC(2001, 0, 1)) / 864e5); c.fillText(W < 500 ? MES3[mm][0].toUpperCase() : MES3[mm], G.L + doy * G.cw, 9); }
  const mx = Math.max(...Z.obs.slice(G.y0 - O0, O1 - O0 + 1));
  const h = G.rh > 4 ? G.rh - 1 : G.rh - .4;
  for (let y = G.y0; y <= O1; y++) {
    const top = G.T + (y - G.y0) * G.rh, i0 = idxDia(y), i1 = idxDia(y + 1);
    c.globalAlpha = alfaCeldas; c.fillStyle = P.r; c.fillRect(G.L, top, (i1 - i0) * G.cw, h);
    for (let i = i0; i < i1; i++) {
      if (!Z.cal[i]) continue;
      const enRacha = i >= mIni && i < mFin;
      c.globalAlpha = alfaCeldas * (enRacha ? 1 : 1 - .72 * racha);
      c.fillStyle = enRacha && racha > 0 ? P.t : colorDia(P, Z, i);
      c.fillRect(G.L + (i - i0) * G.cw, top, Math.max(G.cw, .9), h);
    }
    c.globalAlpha = alfaCeldas;
    if (y % 5 === 0 || y === G.y0) { c.fillStyle = P.s; c.textAlign = 'right'; c.fillText(y, G.L - 6, top + G.rh / 2); c.textAlign = 'left'; }
    const [bx, by, bw, bh] = barCal(G, y, mx);
    c.fillStyle = NINO.has(y) ? P.v : P.vc; c.fillRect(bx, by, bw, bh);
    if (RL.Z.obs[y - O0] === mx) { c.fillStyle = P.t; c.fillText(fmt(mx), bx + bw + 3, top + G.rh / 2); }
  }
  c.globalAlpha = 1;
  if (m && racha > 0) {   // rótulo de la racha
    const f = fechaDe(m.i), y = f.getUTCFullYear(), top = G.T + (y - G.y0) * G.rh;
    const x = G.L + (m.i - idxDia(y)) * G.cw, t1 = `${fmt(m.L)} ${pal[S.v]} seguid${g('as', 'os')}`, t2 = `desde el ${fechaTxt(m.i)}`;
    c.globalAlpha = racha; c.font = `700 ${TABLET ? 16 : 14}px Archivo, sans-serif`;
    const w = Math.max(c.measureText(t1).width, 150), lx = Math.min(Math.max(G.L, x - 10), W - G.Rm - w - 8), ly = top > 70 ? top - 34 : top + G.rh + 18;
    c.lineWidth = 5; c.strokeStyle = P.f; c.strokeText(t1, lx, ly); c.fillStyle = P.t; c.fillText(t1, lx, ly);
    c.font = `${TABLET ? 13.5 : 12}px Archivo, sans-serif`; c.strokeText(t2, lx, ly + 17); c.fillStyle = P.s; c.fillText(t2, lx, ly + 17);
    c.strokeStyle = P.t; c.lineWidth = 1; c.beginPath(); c.moveTo(x + 2, top + (top > 70 ? -1 : G.rh)); c.lineTo(x + 2, top > 70 ? ly + 24 : ly - 12); c.stroke();
    c.globalAlpha = 1; c.font = `${TABLET ? 13 : 11}px Archivo, sans-serif`;
  }
  S.calGeo = G;
}
function morphRejCal(c, W, H, P, u) {   // u = 0: el año en cuadritos; u = 1: esa fila dentro del calendario
  const Gr = geoRej(W, H), Gc = geoCal(W, H), Z = RL.Z, Y = RL.yHoy, top = Gc.T + (Y - Gc.y0) * Gc.rh;
  c.globalAlpha = u; pintarCal(c, W, H, P, 0, u); c.globalAlpha = 1;
  const q = Gr.s - Gr.gap, h = Gc.rh > 4 ? Gc.rh - 1 : Gc.rh - .4;
  diasDe(Y).forEach((di, j) => {
    const x0 = Gr.ox + di.d * Gr.s, y0 = Gr.oy + di.m * Gr.s, x1 = Gc.L + j * Gc.cw, y1 = top;
    const lag = Math.min(1, Math.max(0, u * 1.25 - (di.m / 12) * .25));
    c.fillStyle = colorDia(P, Z, di.gi);
    c.fillRect(x0 + (x1 - x0) * lag, y0 + (y1 - y0) * lag, q + (Math.max(Gc.cw, .9) - q) * lag, q + (h - q) * lag);
  });
  c.globalAlpha = 1 - u; c.fillStyle = P.s; c.textAlign = 'right';
  for (let m = 0; m < 12; m++) c.fillText(W < 500 ? MES3[m][0].toUpperCase() : MES3[m], Gr.ox - 6, Gr.oy + m * Gr.s + q / 2);
  c.textAlign = 'left'; c.globalAlpha = 1;
  $('#capa').hidden = u > .12; S.rejGeo = null;
}
function escalasGraf(paso, W, H) {
  const Z = D[S.v], chico = W < 560, m = { t: 30, r: chico ? 40 : 64, b: 26, l: chico ? 30 : 40 };
  const fin = paso >= 4 ? P1 : O1 + 1;
  const ymax = paso >= 4 ? 365 : paso === 0 ? 100 : Math.max(60, d3.max(Z.obs) * 1.12, paso >= 3 ? d3.max(Z.mod.ssp245[2].slice(0, 40)) * 1.1 : 0);
  const x = d3.scaleLinear([O0, fin], [m.l, W - m.r]), y = d3.scaleLinear([0, ymax], [H - m.b, m.t]);
  if (paso < 4) y.nice();
  return { m, x, y, fin, chico };
}
function morphBarras(c, W, H, P, u) {   // las barras del calendario giran y se vuelven las barras de la gráfica
  if (u >= 1) return;
  pintarCal(c, W, H, P, 0, Math.max(0, 1 - u * 1.6));
  const Gc = geoCal(W, H), Z = RL.Z, { x, y } = escalasGraf(1, W, H);
  const mx = Math.max(...Z.obs.slice(Gc.y0 - O0, O1 - O0 + 1)), bw = Math.max(1, (x(O0 + 1) - x(O0)) * .72);
  for (let Y = O0; Y <= O1; Y++) {
    const n = Z.obs[Y - O0], fin = [x(Y) - bw / 2, y(n), bw, y(0) - y(n)];
    const ini = Y >= Gc.y0 ? barCal(Gc, Y, mx) : [x(Y) - bw / 2, y(0), bw, 0];
    const lag = Math.min(1, Math.max(0, u * 1.3 - (Y - O0) / 40 * .3)), e = d3.easeCubicInOut(lag);
    c.fillStyle = Y < S.b && S.b <= O1 ? P.s : NINO.has(Y) || u > .5 ? P.v : P.vc;
    c.globalAlpha = Y < S.b && S.b <= O1 ? .45 + .55 * (1 - e) : 1;
    c.fillRect(...ini.map((v, i) => v + (fin[i] - v) * e));
  }
  c.globalAlpha = 1;
}

// el enjambre: 1891 distritos, cada uno un punto
const ENJ = new Map();
function geoEnj(W, H) { const T = 30, B = 44; return { xs: d3.scaleSqrt([0, 365], [18, W - 22]), T, B, cy: (T + H - B) / 2, H }; }
function layoutEnj(dec, W, H) {
  const key = `${S.v}|${dec}|${W}|${H}`; if (ENJ.has(key)) return ENJ.get(key);
  const G = geoEnj(W, H), ds = S.I.dist, maxH = d3.max(ds, (d) => d.h);
  const rs = d3.scaleSqrt([0, maxH], [W < 500 ? .8 : 1, W < 500 ? 5 : 8.5]);
  const prev = [...ENJ.values()].find((l) => l.W === W && l.H === H && l.v === S.v);
  const nodes = ds.map((d, i) => { const v = valorMapa(d, dec); return { i, v, r: rs(d.h || 0), x: prev ? prev.x[i] : G.xs(v), y: prev ? prev.y[i] : G.cy + ((i * 0.618034) % 1 - .5) * 40 }; });
  const sim = d3.forceSimulation(nodes).force('x', d3.forceX((n) => G.xs(n.v)).strength(.9)).force('y', d3.forceY(G.cy).strength(.035))
    .force('c', d3.forceCollide((n) => n.r + .35).iterations(2)).stop();
  for (let t = 0; t < 130; t++) sim.tick();
  const L = { W, H, v: S.v, x: new Float32Array(ds.length), y: new Float32Array(ds.length), r: new Float32Array(ds.length), val: new Float32Array(ds.length) };
  nodes.forEach((n) => { L.x[n.i] = n.x; L.y[n.i] = Math.max(G.T + n.r, Math.min(H - G.B - n.r, n.y)); L.r[n.i] = n.r; L.val[n.i] = n.v; });
  ENJ.set(key, L); return L;
}
function pintarEnj(c, W, H, P, esc, k, de) {
  const G = geoEnj(W, H), L = layoutEnj(esc.dec, W, H), e = d3.easeCubicInOut(k);
  const Lp = de && de.k === 'enj' && R.k < 1 ? layoutEnj(de.dec, W, H) : null;
  const cls = clases(S.v), ds = S.I.dist, base = RL.base;
  // guías: lo normal y el doble
  const guias = [[36, 'lo normal'], [73, 'el doble'], [182, 'medio año'], [365, 'todo el año']];
  c.font = `${TABLET ? 13 : 11}px Archivo, sans-serif`;
  guias.forEach(([v, t], gi) => {
    const x = G.xs(v); c.strokeStyle = P.s; c.globalAlpha = gi < 2 ? .5 : .25; c.setLineDash([3, 4]); c.beginPath(); c.moveTo(x, G.T - 6); c.lineTo(x, H - G.B + 6); c.stroke(); c.setLineDash([]);
    c.globalAlpha = 1; c.fillStyle = P.s; c.textAlign = v === 365 ? 'right' : 'center'; c.fillText(t, x, H - G.B + 18); c.fillText(fmt(v), x, H - G.B + 33);
  });
  c.textAlign = 'left';
  const mio = ds.findIndex((d) => d.u === S.u);
  const pos = (i) => (Lp ? [Lp.x[i] + (L.x[i] - Lp.x[i]) * e, Lp.y[i] + (L.y[i] - Lp.y[i]) * e, Lp.val[i] + (L.val[i] - Lp.val[i]) * e] : [L.x[i], L.y[i], L.val[i]]);
  const entra = !de || de.k !== 'enj';
  for (let i = 0; i < ds.length; i++) {
    if (i === mio) continue;
    const [x, y, v] = pos(i);
    c.globalAlpha = entra ? Math.min(1, k * 1.5) : 1;
    c.fillStyle = colorDe(cls, v); c.beginPath(); c.arc(entra ? G.xs(0) + (x - G.xs(0)) * e : x, y, L.r[i], 0, 7); c.fill();
  }
  c.globalAlpha = 1;
  if (mio >= 0) {
    const [x, y, v] = pos(mio), r = Math.max(6, L.r[mio] + 2);
    c.fillStyle = colorDe(cls, v); c.strokeStyle = P.t; c.lineWidth = 2.5; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.stroke();
    const t = `${DIST.n}: ${fmt(v)}`; c.font = `700 ${TABLET ? 15 : 13}px Archivo, sans-serif`;
    const w = c.measureText(t).width, lx = x + r + 8 + w > W ? x - r - 8 - w : x + r + 8;
    c.lineWidth = 5; c.strokeStyle = P.f; c.strokeText(t, lx, y); c.fillStyle = P.t; c.fillText(t, lx, y);
  }
  S.enjGeo = { L, mio };
}
function tipEscena(ev) {
  if (!D || !RL) return;
  const a = ESC_[R.a], tip = $('#gTip'), box = $('#esc'), r = box.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top;
  let html = null;
  if (a.k === 'rej' && S.rejGeo && (a.id === 'normal' || a.id === 'hoy' || a.id === 'nacer')) {
    const G = S.rejGeo.G, d = Math.floor((x - G.ox) / G.s), m = Math.floor((y - G.oy) / G.s);
    const Y = a.id === 'hoy' ? RL.yHoy : RL.yNac, di = m >= 0 && m < 12 && d >= 0 && d < 31 ? diasDe(Y).find((o) => o.m === m && o.d === d) : null;
    if (di) { const Z = RL.Z, L = Z.racha[di.gi]; html = `<b>${fechaTxt(di.gi)}</b><br>${Z.cal[di.gi] ? `${sing[S.v]} de calor intenso${L >= 3 ? ` · ola de ${L} ${pal[S.v]}` : ''}` : `<span class="t-sub">${sing[S.v]} normal</span>`}`; }
  } else if (a.k === 'cal' && S.calGeo) {
    const G = S.calGeo, row = Math.floor((y - G.T) / G.rh), col = Math.floor((x - G.L) / G.cw);
    if (row >= 0 && row < G.filas && col >= 0 && col <= 365) {
      const Y = G.y0 + row, i = idxDia(Y) + col;
      if (i < idxDia(Y + 1)) { const Z = RL.Z, L = Z.racha[i]; html = `<b>${fechaTxt(i)}</b>${Y >= S.b ? ` · tenías ${Y - S.b} años` : ''}<br>${Z.cal[i] ? `${sing[S.v]} de calor intenso${L >= 3 ? ` · ola de ${L} ${pal[S.v]}` : ''}` : `<span class="t-sub">${sing[S.v]} normal</span>`}`; }
    }
  } else if (a.k === 'enj' && S.enjGeo) {
    const { L } = S.enjGeo; let best = -1, bd = 1e9;
    for (let i = 0; i < L.x.length; i++) { const dd = (L.x[i] - x) ** 2 + (L.y[i] - y) ** 2; if (dd < bd) { bd = dd; best = i; } }
    if (best >= 0 && bd < (L.r[best] + 8) ** 2) { const d = S.I.dist[best]; html = `<b>${d.n}</b> <span class="t-sub">${d.p}, ${d.d}</span><br>${fmt(L.val[best])} ${pal[S.v]} al año · ${d.h ? `${fmt(d.h)} habitantes` : 'sin dato de población'}`; }
  }
  if (!html) { tip.hidden = true; return; }
  tip.innerHTML = html; tip.hidden = false; colocar(tip, x, y, r.width);
}
function colocar(tip, x, y, W) {
  const w = tip.offsetWidth; tip.style.left = Math.max(0, Math.min(W - w, x - w / 2)) + 'px'; tip.style.top = Math.max(0, y - tip.offsetHeight - 12) + 'px';
}

let G = null;
function grafica(anim, rehacer) {
  if (!D) return;
  const box = $('#esc'), W = box.clientWidth, H = box.clientHeight; if (W < 120 || H < 120) return;
  const Z = D[S.v], paso = S.paso;
  const { m, x, y, fin, chico } = escalasGraf(paso, W, H);
  const svg = d3.select('#svg').attr('viewBox', `0 0 ${W} ${H}`);
  if (!G || rehacer && G.W !== W) { svg.selectAll('*').remove(); G = null; }
  if (!G) {
    G = { W };
    const defs = svg.append('defs');
    defs.append('clipPath').attr('id', 'clipFut').append('rect');
    defs.append('clipPath').attr('id', 'clipAlta').append('rect');
    G.rej = svg.append('g').attr('class', 'rej');
    G.ex = svg.append('g').attr('class', 'eje');
    G.ey = svg.append('g').attr('class', 'eje');
    G.edad = svg.append('g');
    G.bandaA = svg.append('path').attr('class', 'banda alta').attr('clip-path', 'url(#clipAlta)');
    G.banda = svg.append('path').attr('class', 'banda').attr('clip-path', 'url(#clipFut)');
    G.hind = svg.append('path').attr('class', 'banda');
    G.barras = svg.append('g');
    G.normal = svg.append('line').attr('class', 'normal-l');
    G.normalT = svg.append('text').attr('class', 'normal-t anota-fondo');
    G.tend = svg.append('path').attr('class', 'tend');
    G.medH = svg.append('path').attr('class', 'mediana hind');
    G.medA = svg.append('path').attr('class', 'mediana alta').attr('clip-path', 'url(#clipAlta)');
    G.med = svg.append('path').attr('class', 'mediana').attr('clip-path', 'url(#clipFut)');
    G.tope = svg.append('g').style('opacity', 0); G.tope.append('line').attr('class', 'normal-l').style('stroke-dasharray', '1 3'); G.tope.append('text').attr('class', 'normal-t anota-fondo');
    G.marcas = svg.append('g');
    G.anota = svg.append('g');
    G.cruz = svg.append('line').attr('class', 'cruz').style('opacity', 0);
    G.zona = svg.append('rect').attr('fill', 'transparent');
  }
  const dur = anim && MOV ? 900 : 0;
  const tr = d3.transition().duration(dur).ease(d3.easeCubicInOut);
  const anos = d3.range(O0, P1 + 1);
  const vis = (sel, on) => sel.transition(tr).style('opacity', on ? 1 : 0);

  G.rej.transition(tr).call(d3.axisLeft(y).ticks(chico ? 4 : 6).tickSize(-(W - m.l - m.r)).tickFormat('')).attr('transform', `translate(${m.l},0)`);
  G.rej.select('.domain').remove();
  G.ey.transition(tr).call(d3.axisLeft(y).ticks(chico ? 4 : 6).tickSize(0).tickPadding(6)).attr('transform', `translate(${m.l},0)`);
  G.ey.select('.domain').remove();
  G.ex.transition(tr).call(d3.axisBottom(x).tickValues(paso >= 4 ? d3.range(1990, 2101, chico ? 20 : 10) : d3.range(1985, 2021, 5)).tickFormat(d3.format('d')).tickSize(4)).attr('transform', `translate(0,${H - m.b})`);

  // edades sobre el eje (tu vida)
  const edades = d3.range(0, 101, 20).map((a) => ({ a, Y: S.b + a })).filter((q) => q.Y >= O0 && q.Y <= fin);
  const ed = G.edad.selectAll('g').data(edades, (q) => q.a);
  const edE = ed.enter().append('g').style('opacity', 0);
  edE.append('line').attr('class', 'marca-l'); edE.append('text').attr('class', 'edad-t').attr('text-anchor', 'middle');
  ed.exit().transition(tr).style('opacity', 0).remove();
  edE.merge(ed).transition(tr).style('opacity', 1).attr('transform', (q) => `translate(${x(q.Y)},0)`)
    .call((g) => { g.select('line').attr('y1', m.t - 6).attr('y2', m.t - 1); g.select('text').attr('y', m.t - 11).text((q) => q.a === 0 ? 'naciste' : `${q.a} años`); });

  // normal
  const base = obsEn(Z, O0, BASE1);
  G.normal.transition(tr).attr('x1', x(O0)).attr('x2', x(fin)).attr('y1', y(base)).attr('y2', y(base));
  G.normalT.transition(tr).attr('x', x(fin) - 4).attr('y', y(base) - 7).attr('text-anchor', 'end').text(`lo normal 1981–2010: ${fmt(base)}`);

  G.tope.transition(tr).style('opacity', paso >= 4 ? 1 : 0).attr('transform', `translate(0,${y(365)})`);
  G.tope.select('line').attr('x1', m.l).attr('x2', W - m.r);
  G.tope.select('text').attr('x', m.l + 6).attr('y', 15).text(S.v === 'noc' ? 'todas las noches del año' : 'todos los días del año');

  // barras observadas
  const bw = Math.max(1, (x(O0 + 1) - x(O0)) * .72);
  const bars = G.barras.selectAll('rect').data(Z.obs.map((n, i) => ({ Y: O0 + i, n })), (d) => d.Y);
  const be = bars.enter().append('rect').attr('rx', Math.min(2, bw / 2)).attr('y', y(0)).attr('height', 0);
  be.merge(bars).attr('class', (d) => (d.Y < S.b && S.b <= O1 ? 'barra antes' : 'barra'))
    .transition(tr).delay((d, i) => (paso === 1 && anim && MOV ? i * 18 : 0))
    .attr('x', (d) => x(d.Y) - bw / 2).attr('width', bw)
    .attr('y', (d) => (paso >= 1 ? y(d.n) : y(0))).attr('height', (d) => (paso >= 1 ? y(0) - y(d.n) : 0))
    .style('opacity', paso >= 3 ? .55 : 1);

  // tendencia (Sen)
  const s = DIST[S.v].t / 10, b0 = mediana(Z.obs.map((n, i) => n - s * i));
  G.tend.transition(tr).attr('d', d3.line()([[x(O0), y(b0)], [x(O1), y(b0 + s * (O1 - O0))]]));
  vis(G.tend, paso === 2 || paso === 3);

  // modelos
  const area = (e) => d3.area().x((Y) => x(Y)).y0((Y) => y(modEn(Z, e, 0, Y))).y1((Y) => y(modEn(Z, e, 2, Y))).curve(d3.curveMonotoneX);
  const linea = (e) => d3.line().x((Y) => x(Y)).y((Y) => y(modEn(Z, e, 1, Y))).curve(d3.curveMonotoneX);
  const pas = anos.filter((Y) => Y <= O1), fut = anos.filter((Y) => Y >= O1);
  G.hind.transition(tr).attr('d', area('ssp245')(pas)); vis(G.hind, paso >= 3);
  G.medH.transition(tr).attr('d', linea('ssp245')(pas)); vis(G.medH, paso >= 3);
  G.banda.transition(tr).attr('d', area('ssp245')(fut));
  G.med.transition(tr).attr('d', linea('ssp245')(fut));
  G.bandaA.transition(tr).attr('d', area('ssp585')(fut));
  G.medA.transition(tr).attr('d', linea('ssp585')(fut));
  const revela = (id, on) => {
    const r = d3.select(`#${id} rect`).attr('y', 0).attr('height', H).attr('x', x(O1));
    const ancho = on ? Math.max(0, x(fin) - x(O1)) : 0;
    if (on && anim && MOV && +r.attr('width') < ancho - 2) r.transition().delay(dur * .6).duration(1500).ease(d3.easeCubicInOut).attr('width', ancho);
    else r.interrupt().attr('width', ancho);
  };
  revela('clipFut', paso >= 4); revela('clipAlta', paso >= 5);

  // marcas: hoy, tu año 80 y puntos
  const A = anio80();
  const marcas = [];
  if (paso >= 4) marcas.push({ k: 'hoy', Y: HOY, t: 'hoy' });
  const mk = G.marcas.selectAll('g.m').data(marcas, (d) => d.k);
  const mkE = mk.enter().append('g').attr('class', 'm').style('opacity', 0);
  mkE.append('line').attr('class', 'marca-l'); mkE.append('text').attr('class', 'marca-t');
  mk.exit().transition(tr).style('opacity', 0).remove();
  mkE.merge(mk).transition(tr).style('opacity', 1).attr('transform', (d) => `translate(${x(d.Y)},0)`)
    .call((g) => { g.select('line').attr('y1', m.t).attr('y2', H - m.b); g.select('text').attr('x', 4).attr('y', H - m.b - 6).text((d) => d.t); });

  const notas = [];
  if (paso >= 1 && paso <= 2) {
    const pk = Z.obs.map((n, i) => ({ Y: O0 + i, n })).filter((q) => NINO.has(q.Y)).sort((a, b) => b.n - a.n)[0];
    if (pk && pk.n > base * 1.4) notas.push({ k: 'nino', x: x(pk.Y), y: y(pk.n) - 8, t: `El Niño ${pk.Y}`, a: 'middle' });
  }
  if (paso >= 4) {
    const v = modEn(Z, 'ssp245', 1, A.Y);
    notas.push({ k: 'p80', x: x(A.Y), y: y(v), punto: '', t: `${A.et.toLowerCase()}: ${fmt(v)}`, a: A.Y > 2085 ? 'end' : 'start', dx: A.Y > 2085 ? -9 : 9, dy: 16 });
  }
  if (paso >= 5) {
    const v = modEn(Z, 'ssp585', 1, A.Y);
    notas.push({ k: 'p80a', x: x(A.Y), y: y(v), punto: 'alta', t: `emisiones altas: ${fmt(v)}`, a: A.Y > 2085 ? 'end' : 'start', dx: A.Y > 2085 ? -9 : 9, dy: -8 });
  }
  const an = G.anota.selectAll('g').data(notas, (d) => d.k);
  const anE = an.enter().append('g').style('opacity', 0);
  anE.each(function (d) { const g = d3.select(this); if (d.punto != null) g.append('circle').attr('r', 5).attr('class', `punto ${d.punto}`); g.append('text').attr('class', 'anota anota-fondo'); });
  an.exit().transition(tr).style('opacity', 0).remove();
  anE.merge(an).transition(tr).delay((d) => (d.k.startsWith('p80') && anim ? dur * .6 + 1300 : 0)).style('opacity', 1).attr('transform', (d) => `translate(${d.x},${d.y})`)
    .call((g) => g.select('text').attr('text-anchor', (d) => d.a).attr('dx', (d) => d.dx || 0).attr('dy', (d) => d.dy || 0).text((d) => d.t));

  // leyenda
  const ley = [`<span class="ley-chip"><i style="background:var(--v)"></i>observado (IGP)</span>`];
  if (paso >= 2 && paso <= 3) ley.push(`<span class="ley-chip"><i style="background:var(--tinta);height:2px"></i>tendencia</span>`);
  if (paso >= 3) ley.push(`<span class="ley-chip"><i style="background:var(--vb);border-top:2px solid var(--v)"></i>${S.I.meta.modelos.length} modelos: mediana y rango del 80 %${paso >= 5 ? ', emisiones intermedias' : ''}</span>`);
  if (paso >= 5) ley.push(`<span class="ley-chip"><i style="background:var(--alto);border-top:2px dashed var(--alto-l)"></i>emisiones altas</span>`);
  if (ESC_[R.a].k === 'graf') {
    $('#gLey').innerHTML = ley.join('');
    $('#gSub').textContent = paso >= 4 ? `${pal[S.v]} al año que pasan el umbral de 1981–2010 · de 1981 a 2100` : `${pal[S.v]} al año que pasan el umbral de 1981–2010`;
  }

  // interacción
  G.zona.attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b)
    .on('pointermove pointerdown', (ev) => {
      const [px] = d3.pointer(ev), Y = Math.round(x.invert(px)); if (Y < O0 || Y > fin) return;
      G.cruz.attr('x1', x(Y)).attr('x2', x(Y)).attr('y1', m.t).attr('y2', H - m.b).style('opacity', .4);
      const edad = Y - S.b, lineas = [`<b>${Y}</b>${edad >= 0 ? ` · ${edad === 0 ? 'naciste' : `tenías ${edad} años`.replace('tenías', Y > HOY ? 'tendrás' : 'tenías')}` : ''}`];
      if (Y <= O1 && paso >= 1) lineas.push(`observado: <b>${fmt(Z.obs[Y - O0])}</b> ${pal[S.v]}${NINO.has(Y) ? ' · El Niño' : ''}`);
      if (paso >= 3 && (Y <= O1 || paso >= 4)) lineas.push(`modelos: <b>${fmt(modEn(Z, 'ssp245', 1, Y))}</b> <span class="t-sub">(${fmt(modEn(Z, 'ssp245', 0, Y))}–${fmt(modEn(Z, 'ssp245', 2, Y))})</span>`);
      if (paso >= 5 && Y > O1) lineas.push(`emisiones altas: <b>${fmt(modEn(Z, 'ssp585', 1, Y))}</b>`);
      const tip = $('#gTip'); tip.innerHTML = lineas.join('<br>'); tip.hidden = false; colocar(tip, x(Y), m.t + 40, W);
    })
    .on('pointerleave', () => { $('#gTip').hidden = true; G.cruz.style('opacity', 0); });
}

/* ------------------------------------------------------------------ 4. generaciones */
function valorAnio(Z, Y) { if (Y < O0 || Y > P1) return null; return Y <= O1 ? Z.obs[Y - O0] : modEn(Z, 'ssp245', 1, Y); }
function generaciones() {
  const Z = D[S.v], p = pal[S.v], cls = clases(S.v);
  let gens = [1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020];
  if (!gens.includes(S.b)) gens = [...gens, S.b].sort((a, b) => a - b);
  const cont = $('#gen'), W = cont.clientWidth; if (W < 120) return;
  const L = 44, R = W < 500 ? 40 : 58, rh = W < 500 ? 18 : 22, gap = 5, T = 20;
  const cw = (W - L - R) / 81, H = T + gens.length * (rh + gap) + 24;
  const svg = d3.select(cont).selectAll('svg').data([0]).join('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H);
  svg.selectAll('*').remove();
  const sinDato = css('--rejilla');
  gens.forEach((g, r) => {
    const top = T + r * (rh + gap), tuyo = g === S.b;
    svg.append('text').attr('class', `gen-t${tuyo ? ' tuyo' : ''}`).attr('x', L - 8).attr('y', top + rh / 2 + 4).attr('text-anchor', 'end').text(tuyo ? `tú, ${g}` : g);
    const fila = svg.append('g');
    for (let a = 0; a <= 80; a++) {
      const v = valorAnio(Z, g + a);
      if (v == null) continue;
      fila.append('rect').attr('x', L + a * cw).attr('y', top).attr('width', Math.max(cw - (cw > 4 ? .6 : 0), .8)).attr('height', rh)
        .attr('fill', colorDe(cls, v)).attr('data-y', g + a).attr('data-a', a).attr('data-g', g);
    }
    if (g + 0 <= HOY && g + 80 >= HOY) svg.append('line').attr('x1', L + (HOY - g + .5) * cw).attr('x2', L + (HOY - g + .5) * cw).attr('y1', top - 2).attr('y2', top + rh + 2).attr('stroke', css('--tinta')).attr('stroke-width', 1.5);
    if (tuyo) svg.append('rect').attr('x', L - 1).attr('y', top - 1).attr('width', 81 * cw + 2).attr('height', rh + 2).attr('fill', 'none').attr('stroke', css('--tinta')).attr('stroke-width', 1.5).attr('rx', 2);
    const v80 = valorAnio(Z, g + 80);
    svg.append('text').attr('class', `gen-t${tuyo ? ' tuyo' : ''}`).attr('x', W - R + 8).attr('y', top + rh / 2 + 4).text(v80 == null ? '' : fmt(v80));
  });
  const ax = svg.append('g').attr('transform', `translate(0,${H - 14})`);
  [0, 20, 40, 60, 80].forEach((a) => ax.append('text').attr('class', 'gen-t').attr('x', L + (a + .5) * cw).attr('text-anchor', 'middle').text(a === 0 ? 'al nacer' : `${a} años`));
  svg.append('text').attr('class', 'gen-t').attr('x', W - R + 8).attr('y', 12).text('a los 80');
  svg.append('text').attr('class', 'gen-t').attr('x', 0).attr('y', 12).text('nacidos en');
  svg.on('pointermove pointerdown', (ev) => {
    const t = ev.target; if (!t.dataset || !t.dataset.y) { $('#genTip').hidden = true; return; }
    const Y = +t.dataset.y, v = valorAnio(Z, Y), [px, py] = d3.pointer(ev, cont);
    const tip = $('#genTip');
    tip.innerHTML = `<b>Nacidos en ${t.dataset.g}</b>, a los ${t.dataset.a} años (${Y})<br>${v == null ? '<span class="t-sub">sin datos</span>' : `${fmt(v)} ${p} de calor intenso ${Y <= O1 ? '· observado' : '· mediana de modelos'}`}`;
    tip.hidden = false; colocar(tip, px, py - 6, W);
  }).on('pointerleave', () => { $('#genTip').hidden = true; });
  const E = S.b + 25 <= O1 ? 25 : Math.max(0, O1 - S.b), yo = valorAnio(Z, S.b + E), bebe = valorAnio(Z, 2025 + E);
  $('#genP').innerHTML = `Cada fila es una generación de ${DIST.n}; cada cuadrito, un año de su vida, del nacimiento a los 80. `
    + (yo != null ? `${E ? `Tú llegaste a tus ${E} años` : 'Tú naciste'} con <b>${fmt(yo)} ${p}</b> de calor intenso al año. ` : '')
    + `Quien nace en 2025 ${E ? `llegaría a sus ${E}, en ${2025 + E},` : 'nacería'} con <b>${fmt(bebe)}</b>, con emisiones intermedias.`;
  $('#genLey').innerHTML = leyendaClases(cls, p) + `<span class="ley-chip" style="margin-top:6px"><i style="border:1px dashed var(--suave)"></i>vacío: sin datos (antes de 1981 o después de 2100)</span><span class="ley-chip"><i style="background:var(--tinta);width:2px"></i>hoy</span> Hasta 2020, observado; después, mediana de los modelos.`;
}
function leyendaClases(cls, p) {
  const et = ['≈ lo normal (<45)', '45–60', '60–90', '90–135', '135–200', '200–280', 'más de 280'];
  return `<div class="mapa-ley">${cls.map((c, i) => `<div><i style="background:${c}"></i>${et[i]}</div>`).join('')}</div><span>${p} de calor intenso al año (lo normal: unas 36)</span><br>`;
}

/* ------------------------------------------------------------------ 5. mapa */
async function cargarGeo() {
  const g = await (await fetch('datos/geo.json')).json();
  S.geo = new Map();
  for (const [u, anillos] of Object.entries(g)) {
    const rs = anillos.map((a) => { const out = new Float32Array(a.length); let px = 0, py = 0; for (let i = 0; i < a.length; i += 2) { px += a[i]; py += a[i + 1]; out[i] = px / 1000; out[i + 1] = py / 1000; } return out; });
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    rs.forEach((r) => { for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); y0 = Math.min(y0, r[i + 1]); y1 = Math.max(y1, r[i + 1]); } });
    S.geo.set(u, { rs, bb: [x0, x1, y0, y1] });
  }
  try {   // límites de departamento (referencia)
    const dj = await (await fetch('datos/dep.json')).json();
    S.dep = Object.values(dj).flatMap((an) => an.map((a) => { const out = new Float32Array(a.length); let px = 0, py = 0; for (let i = 0; i < a.length; i += 2) { px += a[i]; py += a[i + 1]; out[i] = px / 1000; out[i + 1] = py / 1000; } return out; }));
  } catch (e) { S.dep = []; }
}
// pocas ciudades, solo para orientarse; no compiten con el color de los distritos
const CIUDADES = [['Piura', -80.63, -5.19], ['Chiclayo', -79.84, -6.77], ['Trujillo', -79.03, -8.11], ['Lima', -77.03, -12.05],
  ['Arequipa', -71.54, -16.40], ['Cusco', -71.97, -13.53], ['Puno', -70.02, -15.84], ['Iquitos', -73.25, -3.75], ['Huancayo', -75.21, -12.07], ['Pucallpa', -74.55, -8.38], ['Tacna', -70.25, -18.01]];
const PERU = [-81.4, -68.6, -18.4, -0.0];
let bbActual = PERU.slice(), valsPrev = null, mapaPaths = new Map(), mapaVisto = false;
function valorMapa(d, i) { return i < 4 ? d[S.v].m[i] : d[S.v].m[i + (S.esc === 'ssp585' ? 4 : 0)]; }
function bbDep() {
  const dep = DIST.d; let b = [1e9, -1e9, 1e9, -1e9];
  S.I.dist.forEach((d) => { if (d.d !== dep) return; const g = S.geo.get(d.u); if (!g) return; b = [Math.min(b[0], g.bb[0]), Math.max(b[1], g.bb[1]), Math.min(b[2], g.bb[2]), Math.max(b[3], g.bb[3])]; });
  const px = (b[1] - b[0]) * .06, py = (b[3] - b[2]) * .06; return [b[0] - px, b[1] + px, b[2] - py, b[3] + py];
}
function mapa(t = 1, vals = null) {
  if (!S.geo || !D) return;
  const cv = $('#mapa'), W = cv.clientWidth, H = cv.clientHeight; if (W < 50) return;
  const dpr = window.devicePixelRatio || 1;
  if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
  const bb = bbActual, cl = Math.cos(((bb[2] + bb[3]) / 2) * Math.PI / 180);
  const k = Math.min((W - 16) / ((bb[1] - bb[0]) * cl), (H - 16) / (bb[3] - bb[2]));
  const ox = (W - (bb[1] - bb[0]) * cl * k) / 2, oy = (H - (bb[3] - bb[2]) * k) / 2;
  const px = (lon) => ox + (lon - bb[0]) * cl * k, py = (lat) => oy + (bb[3] - lat) * k;
  S.proy = { px, py };
  const cls = clases(S.v);
  const v = vals || S.I.dist.map((d) => valorMapa(d, S.dec));
  const borde = css('--fondo'), zoom = S.zoom !== 'peru';
  mapaPaths = new Map();
  S.I.dist.forEach((d, i) => {
    const g = S.geo.get(d.u); if (!g) return;
    if (g.bb[1] < bb[0] || g.bb[0] > bb[1] || g.bb[3] < bb[2] || g.bb[2] > bb[3]) return;
    const p = new Path2D();
    g.rs.forEach((r) => { p.moveTo(px(r[0]), py(r[1])); for (let j = 2; j < r.length; j += 2) p.lineTo(px(r[j]), py(r[j + 1])); p.closePath(); });
    mapaPaths.set(d.u, p);
    const val = valsPrev && t < 1 ? valsPrev[i] + (v[i] - valsPrev[i]) * t : v[i];
    c.fillStyle = colorDe(cls, val); c.fill(p);
    c.strokeStyle = borde; c.lineWidth = zoom ? .6 : .25; c.stroke(p);
  });
  // referencias: límites de departamento y ciudades
  c.strokeStyle = css('--tinta'); c.globalAlpha = .28; c.lineWidth = zoom ? 1.2 : .8; c.beginPath();
  (S.dep || []).forEach((r) => { c.moveTo(px(r[0]), py(r[1])); for (let j = 2; j < r.length; j += 2) c.lineTo(px(r[j]), py(r[j + 1])); });
  c.stroke(); c.globalAlpha = 1;
  const lejos = (x, y) => !DIST || Math.hypot(px(DIST.x) - x, py(DIST.y) - y) > 46;
  c.font = `${TABLET ? 13 : 11.5}px Archivo, sans-serif`; c.textBaseline = 'middle';
  CIUDADES.forEach(([n, lon, lat]) => {
    if (lon < bb[0] || lon > bb[1] || lat < bb[2] || lat > bb[3]) return;
    if (!zoom && W < 500 && !['Lima', 'Piura', 'Arequipa', 'Iquitos', 'Cusco'].includes(n)) return;
    const x = px(lon), y = py(lat); if (!lejos(x, y) || n === DIST.n) return;
    const der = lon < -78.5;   // en la costa norte el rótulo va hacia el mar
    c.fillStyle = css('--tenue'); c.beginPath(); c.arc(x, y, 2, 0, 7); c.fill();
    c.textAlign = der ? 'right' : 'left'; c.lineWidth = 3; c.strokeStyle = borde;
    c.strokeText(n, x + (der ? -6 : 6), y); c.fillText(n, x + (der ? -6 : 6), y);
  });
  c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  const sel = mapaPaths.get(S.u);
  if (sel) {
    c.strokeStyle = css('--tinta'); c.lineWidth = 2.2; c.stroke(sel);
    const x = px(DIST.x), y = py(DIST.y), txt = DIST.n;
    c.font = `700 ${TABLET ? 15 : 13}px Archivo, sans-serif`; const w = c.measureText(txt).width;
    const lx = x + 14 + w > W ? x - 14 - w : x + 14;
    c.lineWidth = 4; c.strokeStyle = borde; c.strokeText(txt, lx, y + 4); c.fillStyle = css('--tinta'); c.fillText(txt, lx, y + 4);
    c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill();
  }
  return v;
}
function textoMapa() {
  const p = pal[S.v], i = S.dec, proy = i >= 4;
  $('#decEt').innerHTML = `${DECS[i]} <span>· ${proy ? `proyección, mediana de ${S.I.meta.modelos.length} modelos` : 'observado (IGP)'}</span>`;
  $('#escSeg').style.visibility = proy ? 'visible' : 'hidden';
  const vals = S.I.dist.map((d) => valorMapa(d, 3)).sort((a, b) => a - b);
  const mio = valorMapa(DIST, 3), pct = Math.round(100 * (1 - d3.bisectRight(vals, mio) / vals.length));
  const vi = valorMapa(DIST, i);
  $('#mapaP').innerHTML = `${DIST.n} en ${DECS[i]}: <b>${fmt(vi)} ${p} de calor intenso al año</b>. En 2011–2020 ${pct <= 50 ? `estuvo en el ${Math.max(1, pct)} % de distritos con más ${p} así` : `quedó por debajo de la mitad de los distritos`}. Toca cualquier distrito para verlo.`;
  const N = S.I.meta.nacional[S.v], hab = S.I.dist.reduce((s, d) => s + d.h, 0);
  const prom = (j) => S.I.dist.reduce((s, d) => s + d.h * valorMapa(d, j), 0) / hab;
  $('#nac').innerHTML = `En 2011–2020, <em>${fmt(N.pob_doble / 1e6, 1)} millones</em> de peruanos vivían en distritos donde ${las()} ${p} de calor intenso ya eran el doble de lo normal o más. Hacia 2051–2060, con emisiones ${S.esc === 'ssp585' ? 'altas' : 'intermedias'}, un peruano promedio tendría ${unas()} <em>${fmt(prom(5))} al año</em>.`;
  $('#zoom').textContent = S.zoom === 'peru' ? `Acercar a ${DIST.d}` : 'Ver todo el Perú';
  $('#mapaLey').outerHTML = `<div class="mapa-ley" id="mapaLey">${clases(S.v).map((c, k) => `<div><i style="background:${c}"></i>${['≈ normal', '45', '60', '90', '135', '200', '280+'][k]}</div>`).join('')}</div>`;
  $('#dec').value = i;
}
function irDecada(i, anim = true) {
  const antes = S.I.dist.map((d) => valorMapa(d, S.dec));
  S.dec = i; textoMapa();
  const despues = S.I.dist.map((d) => valorMapa(d, S.dec));
  if (!anim || !MOV) { valsPrev = null; mapa(1, despues); return; }
  valsPrev = antes; const t0 = performance.now();
  const paso = (t) => { const k = Math.min(1, (t - t0) / 550); mapa(d3.easeCubicInOut(k), despues); if (k < 1) requestAnimationFrame(paso); else valsPrev = null; };
  requestAnimationFrame(paso);
}
function animarZoom(dest, dur = 750) {
  const desde = bbActual.slice(), t0 = performance.now();
  const paso = (t) => { const k = MOV ? Math.min(1, (t - t0) / dur) : 1, e = d3.easeCubicInOut(k); bbActual = desde.map((v, i) => v + (dest[i] - v) * e); mapa(); if (k < 1) requestAnimationFrame(paso); };
  requestAnimationFrame(paso);
}
let play = null;
function reproducir() {
  if (play) { clearInterval(play); play = null; $('#play').textContent = '▶ Reproducir'; return; }
  $('#play').textContent = '❚❚ Pausa';
  let i = S.dec >= 7 ? -1 : S.dec;
  play = setInterval(() => { i++; if (i > 7) { reproducir(); return; } irDecada(i); }, 1150);
  if (S.dec >= 7) irDecada(0);
}
function tocarMapa(ev, click) {
  if (!S.proy) return;
  const cv = $('#mapa'), r = cv.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top;
  const c = cv.getContext('2d'); const dpr = window.devicePixelRatio || 1; c.setTransform(dpr, 0, 0, dpr, 0, 0);
  let hit = null; for (const [u, p] of mapaPaths) if (c.isPointInPath(p, x * dpr, y * dpr)) { hit = u; break; }
  const tip = $('#mapaTip');
  if (!hit) { tip.hidden = true; return; }
  const d = S.porU.get(hit);
  if (click) { F.lugar = true; elegir(hit, S.b); return; }
  tip.innerHTML = `<b>${d.n}</b> <span class="t-sub">${d.p}, ${d.d}</span><br>${fmt(valorMapa(d, S.dec))} ${pal[S.v]} al año · ${d.h ? `${fmt(d.h)} habitantes` : 'sin dato de población'}`;
  tip.hidden = false; colocar(tip, x, y, r.width);
}

/* ------------------------------------------------------------------ búsqueda y ubicación */
function buscar(q) {
  const k = quitar(q.trim()); if (k.length < 2) return [];
  const a = [], b = [];
  for (const d of S.I.dist) { if (d.kn.startsWith(k)) a.push(d); else if (d.k.includes(k)) b.push(d); }
  a.sort((x, y) => y.h - x.h); b.sort((x, y) => y.h - x.h);
  return [...a, ...b].slice(0, 8);
}
let res = [], act = -1;
function mostrarLista() {
  const ul = $('#lista');
  ul.innerHTML = res.map((d, i) => `<li role="option" id="op${i}" aria-selected="${i === act}" data-u="${d.u}">${d.n}<small>${d.p}, ${d.d}</small></li>`).join('');
  ul.hidden = !res.length; $('#q').setAttribute('aria-expanded', !!res.length);
}
function puntoEn(lon, lat, r) {
  let dentro = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const xi = r[i], yi = r[i + 1], xj = r[j], yj = r[j + 1];
    if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) dentro = !dentro;
  }
  return dentro;
}
function ubicar() {
  if (!navigator.geolocation) { $('#lugar').textContent = 'Tu navegador no comparte la ubicación.'; return; }
  $('#lugar').textContent = 'Buscando tu distrito…';
  navigator.geolocation.getCurrentPosition(async ({ coords }) => {
    if (!S.geo) await cargarGeo();
    const { longitude: lon, latitude: lat } = coords;
    let u = null;
    for (const [k, g] of S.geo) { if (lon < g.bb[0] || lon > g.bb[1] || lat < g.bb[2] || lat > g.bb[3]) continue; if (g.rs.some((r) => puntoEn(lon, lat, r))) { u = k; break; } }
    if (!u) u = S.I.dist.reduce((m, d) => ((d.x - lon) ** 2 + (d.y - lat) ** 2 < (m.x - lon) ** 2 + (m.y - lat) ** 2 ? d : m)).u;
    F.lugar = true; await elegir(u, S.b); terminar();
  }, () => { $('#lugar').textContent = 'No pudimos leer tu ubicación: escribe tu distrito.'; }, { timeout: 9000 });
}

/* ------------------------------------------------------------------ guía para llenar la frase */
let populares = null;
const POPULARES = () => (populares ||= [...S.I.dist].sort((a, b) => b.h - a.h).slice(0, 6));
function guiar(error) {
  const g = $('#guia'), a = $('#anio'), q = $('#q'), listo = F.anio && F.lugar;
  a.classList.toggle('pide', !F.anio); q.classList.toggle('pide', F.anio && !F.lugar);
  g.classList.toggle('error', !!error);
  g.innerHTML = error ? `<b>!</b>${error}`
    : !F.anio ? `<b>1</b>Escribe el año en que naciste`
    : !F.lugar ? `<b>2</b>Ahora escribe tu distrito, o usa tu ubicación`
    : `<b>✓</b>Listo: ${DIST ? DIST.n : ''}, ${S.b}. Puedes cambiar el año o el distrito cuando quieras.`;
  $('#ir').hidden = !listo;
  $('#lugar').textContent = listo ? '' : `Mientras tanto, abajo ves un ejemplo: ${DIST ? DIST.n : ''}, ${S.b}.`;
}
async function tomarLugar(u) {
  res = []; mostrarLista(); F.lugar = true; $('#q').blur();
  await elegir(u, S.b);
  if (!F.anio) $('#anio').focus(); else terminar();
}
function terminar() {   // la primera vez que la frase queda completa, baja sola al resultado
  guiar();
  if (F.anio && F.lugar && !F.bajo) { F.bajo = true; setTimeout(() => $('#relato').scrollIntoView({ behavior: MOV ? 'smooth' : 'auto' }), 450); }
}
function otraPersona() {   // para pasar la tablet a la siguiente persona
  F.anio = F.lugar = F.bajo = false; S.zoom = 'dep'; mapaVisto = false; $('#otra').hidden = true;
  scrollTo({ top: 0, behavior: 'auto' });
  elegir('150132', 1990).then(() => setTimeout(() => $('#anio').focus(), 250));
}

/* ------------------------------------------------------------------ arranque */
async function iniciar() {
  document.body.dataset.v = S.v;
  await cargarIndice();
  const h = location.hash.slice(1).split('-');
  if (h[0] && S.porU.has(h[0])) { S.u = h[0]; F.lugar = true; }
  if (h[1] >= 1930 && h[1] <= 2025) { S.b = +h[1]; F.anio = true; }
  F.bajo = F.anio && F.lugar;
  if (h[2] === 'dia') S.v = 'dia';
  const geo = cargarGeo();
  await elegir(S.u, S.b);
  await geo; mapa();

  const q = $('#q');
  q.addEventListener('input', () => { res = buscar(q.value); act = res.length ? 0 : -1; mostrarLista(); });
  q.addEventListener('focus', () => { q.select(); if (!q.value.trim()) { res = POPULARES(); act = -1; mostrarLista(); } });
  q.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { act = Math.min(res.length - 1, act + 1); mostrarLista(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { act = Math.max(0, act - 1); mostrarLista(); e.preventDefault(); }
    else if (e.key === 'Enter' && res[act]) { tomarLugar(res[act].u); }
    else if (e.key === 'Escape') { res = []; mostrarLista(); }
  });
  q.addEventListener('blur', () => setTimeout(() => { res = []; mostrarLista(); q.value = F.lugar && DIST ? DIST.n : ''; }, 180));
  $('#lista').addEventListener('pointerdown', (e) => { const li = e.target.closest('li'); if (!li) return; e.preventDefault(); tomarLugar(li.dataset.u); });
  const anio = $('#anio');
  anio.addEventListener('input', () => {
    anio.value = anio.value.replace(/\D/g, '').slice(0, 4);
    if (anio.value.length < 4) { if (!F.anio) guiar(); return; }
    const b = +anio.value;
    if (b < 1930 || b > 2025) { guiar(`Ese año no está: escribe uno entre 1930 y 2025`); return; }
    F.anio = true; elegir(S.u, b);
    if (!F.lugar) q.focus(); else { anio.blur(); terminar(); }
  });
  anio.addEventListener('focus', () => anio.select());
  anio.addEventListener('blur', () => { anio.value = F.anio ? S.b : (anio.value.length === 4 ? anio.value : ''); if (!F.anio) guiar(); });
  anio.addEventListener('keydown', (e) => { if (e.key === 'Enter') anio.blur(); });
  $('#ir').addEventListener('click', () => $('#relato').scrollIntoView({ behavior: MOV ? 'smooth' : 'auto' }));
  $('#otra').addEventListener('click', otraPersona);
  addEventListener('scroll', () => { $('#otra').hidden = !(F.anio && F.lugar) || scrollY < innerHeight * .8; }, { passive: true });
  $('#ubicar').addEventListener('click', ubicar);
  document.querySelectorAll('#vSeg button').forEach((b) => b.addEventListener('click', () => { S.v = b.dataset.v; history.replaceState(null, '', F.anio && F.lugar ? `#${S.u}-${S.b}-${S.v}` : location.pathname); pintarTodo(); }));
  document.querySelectorAll('#escSeg button').forEach((b) => b.addEventListener('click', () => {
    S.esc = b.dataset.e; document.querySelectorAll('#escSeg button').forEach((x) => x.setAttribute('aria-selected', x === b)); irDecada(S.dec);
  }));
  $('#dec').addEventListener('input', (e) => irDecada(+e.target.value));
  $('#play').addEventListener('click', reproducir);
  $('#zoom').addEventListener('click', () => { S.zoom = S.zoom === 'peru' ? 'dep' : 'peru'; textoMapa(); animarZoom(S.zoom === 'peru' ? PERU : bbDep()); });
  const cm = $('#mapa');
  cm.addEventListener('pointermove', (e) => tocarMapa(e, false));
  cm.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') tocarMapa(e, false); });
  cm.addEventListener('pointerleave', () => { $('#mapaTip').hidden = true; });
  cm.addEventListener('click', (e) => tocarMapa(e, true));
  const ce = $('#lienzo');
  ce.addEventListener('pointermove', tipEscena); ce.addEventListener('pointerdown', tipEscena);
  ce.addEventListener('pointerleave', () => { $('#gTip').hidden = true; });
  // el mapa empieza en tu departamento y se aleja hasta el Perú; luego recorre las décadas
  new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting || mapaVisto) return;
    mapaVisto = true; irDecada(3, false);
    if (!MOV) { S.zoom = 'peru'; bbActual = PERU.slice(); textoMapa(); mapa(); return; }
    setTimeout(() => { S.zoom = 'peru'; textoMapa(); animarZoom(PERU, 1600); }, 900);
    setTimeout(() => { irDecada(0); setTimeout(reproducir, 600); }, 3000);
  }), { threshold: .45 }).observe(cm);
  let rz, tam = ''; new ResizeObserver(() => { clearTimeout(rz); rz = setTimeout(() => {
    if (!D) return; const t = `${innerWidth}x${innerHeight}`; if (t !== tam) { tam = t; ENJ.clear(); }
    grafica(false, true); irEscena(R.a, false); generaciones(); mapa(); }, 120); }).observe(document.body);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { rotularTema(); D && pintarTodo(); });
  $('#tema').addEventListener('click', () => {
    const t = oscuro() ? 'light' : 'dark';
    document.documentElement.dataset.theme = t; try { localStorage.setItem('tema', t); } catch (e) { /* sin almacenamiento */ }
    rotularTema(); if (D) pintarTodo();
  });
  rotularTema();
}
function rotularTema() {   // el botón dice a qué modo cambia (para presentar en tablet bajo luz fuerte o en sala oscura)
  const b = $('#tema'); if (!b) return;
  b.textContent = oscuro() ? '☀ Modo claro' : '☾ Modo oscuro';
}
iniciar();
