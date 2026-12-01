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

const S = { I: null, porU: new Map(), cache: new Map(), u: '150132', b: 1990, v: 'noc', esc: 'ssp245', paso: 0, dec: 3, zoom: 'peru', geo: null };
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
  pintarTodo(true);
  if (scroll) $('#titular').scrollIntoView({ behavior: MOV ? 'smooth' : 'auto' });
}
function pintarTodo(anim) {
  document.body.dataset.v = S.v;
  document.querySelectorAll('.titular .seg button').forEach((b) => b.setAttribute('aria-selected', b.dataset.v === S.v));
  titular(); calendario(anim); textosPasos(); grafica(anim, true); generaciones(); textoMapa(); mapa();
}

/* ------------------------------------------------------------------ 1. titular */
function anio80() {
  let Y = S.b + 80, et = 'A tus 80', pie = `en ${Y}`;
  if (Y > P1) { Y = P1; et = 'En 2100'; pie = `tendrás ${P1 - S.b} años`; }
  else if (Y < 2040) { Y = 2050; et = 'En 2050'; pie = `tendrías ${2050 - S.b} años`; }
  return { Y, et, pie };
}
function nacer() {
  const Z = D[S.v];
  if (S.b <= BASE1) return { val: obsEn(Z, O0, BASE1), pie: S.b < O0 ? 'lo normal en 1981–2010, el registro más antiguo' : 'lo normal en 1981–2010' };
  return { val: modEn(Z, 'ssp245', 1, S.b), pie: `en ${S.b}, según los modelos` };
}
function contar(el, a, b) {
  if (!MOV) { el.textContent = fmt(b); return; }
  d3.select(el).transition().duration(900).ease(d3.easeCubicOut).tween('t', () => { const i = d3.interpolateNumber(a, b); return (t) => { el.textContent = fmt(i(t)); }; });
}
function titular() {
  const Z = D[S.v], p = pal[S.v];
  const n0 = nacer(), t1 = obsEn(Z, 2011, O1), A = anio80();
  const v80 = modEn(Z, 'ssp245', 1, A.Y), lo = modEn(Z, 'ssp245', 0, A.Y), hi = modEn(Z, 'ssp245', 2, A.Y);
  $('#t0e').textContent = S.b <= BASE1 ? `Cuando naciste` : `Cuando naciste`;
  $('#t0p').textContent = `${p} al año · ${n0.pie}`;
  $('#t1p').textContent = `${p} al año · observado`;
  $('#t2e').textContent = A.et;
  $('#t2p').textContent = `${A.pie} · entre ${fmt(lo)} y ${fmt(hi)} según los modelos`;
  for (const [id, v] of [['#t0', n0.val], ['#t1', t1], ['#t2', v80]]) { const el = $(id); contar(el, +(el.dataset.v || 0), Math.round(v)); el.dataset.v = Math.round(v); }
  const r = t1 / n0.val, dec10 = Math.round(v80 / 365 * 10);
  const cambio = t1 - n0.val < 3 ? `casi lo mismo` : r >= 1.5 ? `${fmt(r, 1)} veces más` : `${fmt(t1 - n0.val)} más al año`;
  const cuando = S.b < O0 ? 'En los años en que creciste' : `En ${S.b}, cuando naciste,`;
  $('#frase').innerHTML = `${cuando} ${DIST.n} tenía ${unas()} ${fmt(n0.val)} ${p} de calor intenso al año. Entre 2011 y 2020 tuvo ${fmt(t1)}: <em>${cambio}</em>. `
    + `Si las emisiones siguen un camino intermedio, ${A.et === 'A tus 80' ? `cuando cumplas 80, en ${A.Y},` : `en ${A.Y},`} serían ${unas()} <em>${fmt(v80)}</em>: ${dec10 >= 10 ? `${S.v === 'noc' ? 'casi todas' : 'casi todos'} ${las()}` : `${dec10} de cada 10`} ${p} del año.`;
}

/* ------------------------------------------------------------------ 2. calendario */
let calRevelado = false, calAnim = 1;
function calendario(anim) {
  const Z = D[S.v], p = pal[S.v];
  const y0 = S.b > O1 ? O0 : Math.max(O0, S.b), desde = idxDia(y0), hasta = idxDia(O1 + 1);
  let calientes = 0; for (let i = desde; i < hasta; i++) calientes += Z.cal[i];
  const { olas, mejor } = rachas(Z, desde);
  const mesU = MESES[new Date(Date.UTC(2001, 0, 1 + Z.um)).getUTCMonth()];
  const verbo = S.v === 'noc' ? `no baja de` : `pasa de`;
  $('#calH').textContent = S.v === 'noc' ? 'Cada punto es una noche de tu vida' : 'Cada punto es un día de tu vida';
  const intro = S.b > O1 ? `Naciste después de 2020, cuando terminan los registros: este es el calendario de ${DIST.n} de 1981 a 2020.`
    : S.b < O0 ? `Los registros empiezan en 1981. Desde entonces, ${DIST.n} tuvo` : `Desde que naciste hasta 2020, ${DIST.n} tuvo`;
  const total = hasta - desde;
  let t = S.b > O1 ? `${intro} ` : `${intro} <b>${fmt(calientes)} ${p} de calor intenso</b> de ${fmt(total)}. `;
  t += `Aquí, ${S.v === 'noc' ? 'una noche' : 'un día'} de ${mesU} cuenta si la sensación térmica ${verbo} ${fmt(Z.u, 1)} °C. `;
  t += `${fmt(olas)} veces fueron <b>olas</b>: tres o más seguidas.`;
  if (mejor) {
    const ini = fechaDe(mejor.i).getUTCFullYear();
    t += ` En ${oscuro() ? 'blanco' : 'negro'}, la racha más larga: <b>${fmt(mejor.L)} ${p} seguid${S.v === 'noc' ? 'as' : 'os'}</b> desde el ${fechaTxt(mejor.i)}${NINO.has(ini) ? ', con El Niño' : ''}.`;
  }
  $('#calP').innerHTML = t;
  $('#calLey').innerHTML = `<span class="ley-chip"><i style="background:var(--vc)"></i>${S.v === 'noc' ? 'noche' : 'día'} de calor intenso</span><span class="ley-chip"><i style="background:var(--v)"></i>dentro de una ola (3 o más)</span><span class="ley-chip"><i style="background:var(--tinta)"></i>racha más larga</span><span class="ley-chip">a la derecha: total del año</span>`;
  S.calInfo = { y0, mejor };
  if (anim && calRevelado && MOV) animarCal(); else dibujarCal(1);
}
function animarCal() {
  const t0 = performance.now();
  const paso = (t) => { calAnim = Math.min(1, (t - t0) / 1400); dibujarCal(calAnim); if (calAnim < 1) requestAnimationFrame(paso); };
  requestAnimationFrame(paso);
}
function dibujarCal(prog) {
  const cv = $('#cal'), Z = D[S.v]; if (!Z) return;
  const W = cv.parentElement.clientWidth; if (W < 50) return;
  const { y0, mejor } = S.calInfo;
  const filas = O1 - y0 + 1, L = 40, R = W < 500 ? 46 : 74, T = 18;
  const cw = (W - L - R) / 366, rh = Math.max(6, Math.min(15, Math.round(cw * 5.6)));
  const H = T + filas * rh + 4;
  const dpr = window.devicePixelRatio || 1;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.height = H + 'px';
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
  const colV = css('--v'), colC = css('--vc'), colT = css('--tinta'), colR = css('--rejilla'), colS = css('--tenue');
  c.font = `${TABLET ? 13 : 11}px Archivo, sans-serif`; c.fillStyle = colS; c.textBaseline = 'middle';
  for (let m = 0; m < 12; m++) { const doy = Math.round((Date.UTC(2001, m, 1) - Date.UTC(2001, 0, 1)) / 864e5); c.fillText(W < 500 ? MES3[m][0].toUpperCase() : MES3[m], L + doy * cw, 8); }
  const visibles = Math.ceil(filas * prog);
  const mx = Math.max(...Z.obs.slice(y0 - O0));
  const mIni = mejor ? mejor.i : -1, mFin = mejor ? mejor.i + mejor.L : -1;
  for (let r = 0; r < visibles; r++) {
    const y = y0 + r, top = T + r * rh, i0 = idxDia(y), i1 = idxDia(y + 1);
    c.fillStyle = colR; c.fillRect(L, top, (i1 - i0) * cw, rh - 1);
    for (let i = i0; i < i1; i++) {
      if (!Z.cal[i]) continue;
      c.fillStyle = i >= mIni && i < mFin ? colT : Z.racha[i] >= 3 ? colV : colC;
      c.fillRect(L + (i - i0) * cw, top, Math.max(cw, .9), rh - 1);
    }
    if (y % 5 === 0 || r === 0) { c.fillStyle = colS; c.textAlign = 'right'; c.fillText(y, L - 6, top + rh / 2); c.textAlign = 'left'; }
    const n = Z.obs[y - O0], bw = (R - 26) * n / Math.max(mx, 1);
    c.fillStyle = NINO.has(y) ? colV : colC; c.fillRect(W - R + 6, top + 1, bw, rh - 3);
    if (n === mx) { c.fillStyle = colT; c.fillText(fmt(n), W - R + 8 + bw, top + rh / 2); }
  }
  S.calGeo = { L, T, cw, rh, y0, filas, W };
}
function tipCal(ev) {
  const g = S.calGeo, tip = $('#calTip'); if (!g || !D) return;
  const rect = $('#cal').getBoundingClientRect(), x = ev.clientX - rect.left, y = ev.clientY - rect.top;
  const r = Math.floor((y - g.T) / g.rh), col = Math.floor((x - g.L) / g.cw);
  if (r < 0 || r >= g.filas || col < 0 || col > 365) { tip.hidden = true; return; }
  const Y = g.y0 + r, i = idxDia(Y) + col; if (i >= idxDia(Y + 1)) { tip.hidden = true; return; }
  const Z = D[S.v], caliente = Z.cal[i], L = Z.racha[i];
  tip.innerHTML = `<b>${fechaTxt(i)}</b><br>${caliente ? `${sing[S.v]} de calor intenso${L >= 3 ? ` · ola de ${L} ${pal[S.v]}` : ''}` : `<span class="t-sub">${sing[S.v]} normal</span>`}`;
  tip.hidden = false; colocar(tip, x, y, g.W);
}
function colocar(tip, x, y, W) {
  const w = tip.offsetWidth; tip.style.left = Math.max(0, Math.min(W - w, x - w / 2)) + 'px'; tip.style.top = (y - tip.offsetHeight - 12) + 'px';
}

/* ------------------------------------------------------------------ 3. tu vida entera (scrollytelling) */
const PASOS = 6;
function textosPasos() {
  const Z = D[S.v], p = pal[S.v], s = sing[S.v];
  const base = obsEn(Z, O0, BASE1), t1 = obsEn(Z, 2011, O1);
  const mesU = MESES[new Date(Date.UTC(2001, 0, 1 + Z.um)).getUTCMonth()];
  const picos = Z.obs.map((n, i) => ({ y: O0 + i, n })).sort((a, b) => b.n - a.n).slice(0, 2).sort((a, b) => a.y - b.y);
  const ni = picos.filter((q) => NINO.has(q.y));
  const tr = DIST[S.v].t, pv = DIST[S.v].pv;
  const A = anio80(), mh = Z.mh, nm = S.I.meta.modelos.length;
  const v80 = modEn(Z, 'ssp245', 1, A.Y), lo = modEn(Z, 'ssp245', 0, A.Y), hi = modEn(Z, 'ssp245', 2, A.Y), v80h = modEn(Z, 'ssp585', 1, A.Y);
  const a80 = A.et === 'A tus 80' ? `cuando cumplas 80, en ${A.Y}` : `en ${A.Y}`;
  const T = [];
  T.push(`Empecemos por lo normal. Para ${DIST.n} tomamos sus ${p} de 1981 a 2010 y marcamos el 10 % más caluroso de cada época del año. Una ${s === 'día' ? 'jornada' : 'noche'} de ${mesU} entra si la sensación térmica ${S.v === 'noc' ? 'no baja de' : 'pasa de'} ${fmt(Z.u, 1)} °C. Así definido, pasaba <em>unas ${fmt(base)} veces al año</em>: la línea punteada.`);
  T.push(`Esto es lo que pasó de verdad. Cada barra es un año${S.b > O0 && S.b <= O1 ? '; en gris, los años antes de que nacieras' : ''}. ${picos.map((q) => `${q.y} tuvo ${fmt(q.n)}`).join(' y ')}${ni.length ? `: ${ni.length > 1 ? 'los dos con' : 'con'} El Niño` : ''}. En 2011–2020 el promedio fue <em>${fmt(t1)} al año</em>.`);
  let tt;
  if (tr <= 0) tt = `La línea recta es la tendencia de 1981 a 2020, y aquí no sube: ${fmt(tr, 1)} ${p} por década. El calor en este distrito ha ido y venido con El Niño.`;
  else if (pv < .05) tt = `La línea recta es la tendencia: <em>${fmt(tr, 1)} ${p} más por década</em>. Con la prueba de Mann-Kendall, una subida así saldría por puro azar ${pv < .01 ? 'menos de 1 vez de cada 100' : `unas ${fmt(Math.max(1, Math.round(pv * 100)))} veces de cada 100`}.<span class="t-chico">Preblanqueamos la serie para que los años de El Niño seguidos no inflen la prueba.</span>`;
  else tt = `La línea recta es la tendencia: ${fmt(tr, 1)} ${p} más por década. Pero los años de El Niño pesan tanto que la prueba de Mann-Kendall todavía no la separa del azar (p = ${fmt(pv, 2)}).<span class="t-chico">Con diez años más de datos la respuesta podría cambiar.</span>`;
  T.push(tt);
  let tm = `Ahora entran ${nm} modelos climáticos. No saben en qué año cae cada El Niño, por eso su curva es suave. Para 2011–2020 su mediana da <em>${fmt(mh)} ${p} al año</em>; lo observado fue ${fmt(t1)}.`;
  if (mh > t1 * 1.35) tm += ` En este distrito los modelos ya iban por encima de lo observado: lee su futuro como un techo, no como una cifra exacta.`;
  else if (mh < t1 / 1.35) tm += ` Aquí los modelos se quedan cortos frente a lo observado: el futuro podría ser más caluroso.`;
  else tm += ` Coinciden bastante bien.`;
  T.push(tm);
  T.push(`Si las emisiones siguen un camino intermedio, ${a80} ${DIST.n} tendría <em>${unas()} ${fmt(v80)} ${p} de calor intenso al año</em>. Según el modelo, entre ${fmt(lo)} y ${fmt(hi)}.<span class="t-chico">Ya no serían ${S.v === 'noc' ? 'raras' : 'raros'}: el umbral sigue siendo el de 1981–2010.</span>`);
  T.push(`Con emisiones altas serían <em>${fmt(v80h)}</em>. La distancia entre las dos curvas es lo que todavía se puede decidir.<span class="t-chico">Pasa el dedo o el cursor por la gráfica para ver cualquier año.</span>`);
  const cont = $('#pasos');
  if (!cont.children.length) {
    for (let i = 0; i < PASOS; i++) { const d = document.createElement('div'); d.className = 'paso'; d.dataset.i = i; d.innerHTML = '<div class="tarjeta"></div>'; cont.appendChild(d); }
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { S.paso = +e.target.dataset.i; marcarPaso(); grafica(true); } }), { rootMargin: innerWidth >= 900 ? '-45% 0px -50% 0px' : '-68% 0px -30% 0px' });
    cont.querySelectorAll('.paso').forEach((d) => io.observe(d));
  }
  cont.querySelectorAll('.tarjeta').forEach((t, i) => { t.innerHTML = T[i]; });
  marcarPaso();
  $('#gTit').textContent = `${S.v === 'noc' ? 'Noches' : 'Días'} de calor intenso al año en ${DIST.n}`;
}
function marcarPaso() { document.querySelectorAll('.paso').forEach((d) => d.classList.toggle('activo', +d.dataset.i === S.paso)); }

let G = null;
function grafica(anim, rehacer) {
  if (!D) return;
  const box = $('#graf'), W = box.clientWidth, H = box.clientHeight; if (W < 120 || H < 120) return;
  const Z = D[S.v], paso = S.paso, chico = W < 560;
  const m = { t: 30, r: chico ? 40 : 64, b: 26, l: chico ? 30 : 40 };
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
  const fin = paso >= 4 ? P1 : O1 + 1;
  const ymax = paso >= 4 ? 365 : paso === 0 ? 100 : Math.max(60, d3.max(Z.obs) * 1.12, paso >= 3 ? d3.max(Z.mod.ssp245[2].slice(0, 40)) * 1.1 : 0);
  const x = d3.scaleLinear([O0, fin], [m.l, W - m.r]);
  const y = d3.scaleLinear([0, ymax], [H - m.b, m.t]);
  if (paso < 4) y.nice();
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
  $('#gLey').innerHTML = ley.join('');
  $('#gSub').textContent = paso >= 4 ? `${pal[S.v]} al año que pasan el umbral de 1981–2010 · de 1981 a 2100` : `${pal[S.v]} al año que pasan el umbral de 1981–2010`;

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
  const v40a = media([1998, 1999, 2000, 2001, 2002].map((Y) => valorAnio(Z, Y)));
  $('#genP').innerHTML = `Cada fila es una generación de ${DIST.n}; cada cuadrito, un año de su vida, del nacimiento a los 80. Quien nació en 1960 llegó a sus 40 con ${unas()} <b>${fmt(v40a)} ${p}</b> de calor intenso al año. Quien nació en 2020 llegaría a sus 40 con <b>${fmt(valorAnio(Z, 2060))}</b>, con emisiones intermedias.`;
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
}
const PERU = [-81.4, -68.6, -18.4, -0.0];
let bbActual = PERU.slice(), valsPrev = null, mapaPaths = new Map();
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
function animarZoom(dest) {
  const desde = bbActual.slice(), t0 = performance.now();
  const paso = (t) => { const k = MOV ? Math.min(1, (t - t0) / 750) : 1, e = d3.easeCubicInOut(k); bbActual = desde.map((v, i) => v + (dest[i] - v) * e); mapa(); if (k < 1) requestAnimationFrame(paso); };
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
  if (F.anio && F.lugar && !F.bajo) { F.bajo = true; setTimeout(() => $('#titular').scrollIntoView({ behavior: MOV ? 'smooth' : 'auto' }), 450); }
}
function otraPersona() {   // para pasar la tablet a la siguiente persona
  F.anio = F.lugar = F.bajo = false; S.zoom = 'peru'; $('#otra').hidden = true;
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
  $('#ir').addEventListener('click', () => $('#titular').scrollIntoView({ behavior: MOV ? 'smooth' : 'auto' }));
  $('#otra').addEventListener('click', otraPersona);
  addEventListener('scroll', () => { $('#otra').hidden = !(F.anio && F.lugar) || scrollY < innerHeight * .8; }, { passive: true });
  $('#ubicar').addEventListener('click', ubicar);
  document.querySelectorAll('.titular .seg button').forEach((b) => b.addEventListener('click', () => { S.v = b.dataset.v; history.replaceState(null, '', `#${S.u}-${S.b}-${S.v}`); pintarTodo(true); }));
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
  const cc = $('#cal');
  cc.addEventListener('pointermove', tipCal); cc.addEventListener('pointerdown', tipCal);
  cc.addEventListener('pointerleave', () => { $('#calTip').hidden = true; });

  new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting && !calRevelado) { calRevelado = true; if (MOV) animarCal(); } }), { threshold: .25 }).observe(cc);
  let mapaVisto = false;
  new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting && !mapaVisto && MOV) { mapaVisto = true; irDecada(0, false); setTimeout(reproducir, 700); } }), { threshold: .45 }).observe(cm);
  let rz; new ResizeObserver(() => { clearTimeout(rz); rz = setTimeout(() => { if (!D) return; dibujarCal(1); grafica(false, true); generaciones(); mapa(); }, 120); }).observe(document.body);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { rotularTema(); D && pintarTodo(false); });
  $('#tema').addEventListener('click', () => {
    const t = oscuro() ? 'light' : 'dark';
    document.documentElement.dataset.theme = t; try { localStorage.setItem('tema', t); } catch (e) { /* sin almacenamiento */ }
    rotularTema(); if (D) pintarTodo(false);
  });
  rotularTema();
}
function rotularTema() {   // el botón dice a qué modo cambia (para presentar en tablet bajo luz fuerte o en sala oscura)
  const b = $('#tema'); if (!b) return;
  b.textContent = oscuro() ? '☀ Modo claro' : '☾ Modo oscuro';
}
iniciar();
