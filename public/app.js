// app.js: estado en localStorage, pintar las tarjetas y responder a los botones. La matemática está en calculos.js.
import * as c from './calculos.js';

const CLAVE = 'moneda-a-moneda';
const NOMBRES = { parejo: 'Parejo', escalera: 'Escalera', plazo: 'Con plazo' };
const $ = sel => document.querySelector(sel);
const form = $('#configurar');

// Estado: { N, reto: {tipo, m, n, a1}, alcancia: {diametro, alto, f}, inicio, depositos: [{fecha, n}] }
let s = cargar();
function cargar() {
  try { return JSON.parse(localStorage.getItem(CLAVE)) ?? {}; } catch { return {}; }
}
const guardar = () => { localStorage.setItem(CLAVE, JSON.stringify(s)); pintar(); };

// Formato chileno: 100.000, “3 monedas”, 0,643
const miles = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const pesos = n => '$' + miles(n);
const mon = n => `${miles(n)} moneda${n === 1 ? '' : 's'}`;
const dec = (x, d = 1) => String(Number(x.toFixed(d))).replace('.', ',').replace('-', '−');
const fecha = f => new Date(f).toLocaleDateString('es-CL', { day: 'numeric', month: 'long' });
const fechaLarga = f => new Date(f).toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' });
const sumaTexto = v => (v.length <= 6 ? v.join(' + ') : `${v.slice(0, 3).join(' + ')} + … + ${v.at(-1)}`);
const cuenta = lineas => `<div class="cuenta">${lineas.map(l => `<p>${l}</p>`).join('')}</div>`;
const comoSeCalcula = (id, html, titulo = '¿Cómo se calcula?') => `<details id="${id}"><summary>${titulo}</summary>${html}</details>`;

// Datos derivados del estado
const llevo = () => c.suma(s.depositos.map(d => d.n));
const alcancia = () => s.alcancia ?? c.ALCANCIA; // los datos guardados por versiones viejas no la traen
const cabenMonedas = () => { const { diametro, alto, f } = alcancia(); return c.capacidad(diametro, alto, f); };
function retoActual() {
  const r = s.reto;
  if (r.tipo === 'parejo') return c.retoParejo(s.N, r.m);
  if (r.tipo === 'plazo') return c.retoConPlazo(s.N, r.n, r.a1);
  return c.retoEscalera(s.N);
}
// Vectores d y a hasta la semana actual k (k = 0 es la semana 1), con sus acumulados D y A
function seguimiento() {
  const reto = retoActual();
  const k = Math.floor(c.diaDesde(s.inicio, new Date()) / 7);
  const semanas = Math.max(reto.length, k + 1);
  const a = reto.concat(Array(semanas - reto.length).fill(0));
  const d = c.vectorSemanal(s.depositos, s.inicio, semanas);
  const D = c.acumulados(d), A = c.acumulados(a);
  return { d, a, D, A, k, dif: D[k] - A[k] };
}

// Tarjeta Alcancía: total, avance, si va al día, botones y últimos depósitos
function pintarAlcancia() {
  const N = s.N, L = llevo(), g = seguimiento(), k = g.k, C = cabenMonedas();
  const pct = Math.min(100, Math.floor(L / N * 100));
  const [cls, txt] = L >= N ? ['bien', '✓ ¡Llegaste a tu meta!']
    : g.dif > 0 ? ['bien', `↗ Vas ${mon(g.dif)} adelante del reto`]
    : g.dif < 0 ? ['mal', `↘ Vas ${mon(-g.dif)} atrás del reto`]
    : ['bien', '✓ Vas al día con el reto'];
  const ultimos = s.depositos.map((d, i) => [d, i]).slice(-5).reverse();
  return `
    <h2>Tu alcancía</h2>
    <p class="grande">${pesos(c.aPesos(L))}</p>
    <p><b>${miles(L)}</b> de ${mon(N)} (${pesos(c.aPesos(N))}) · ${pct} %</p>
    <progress max="${N}" value="${Math.min(L, N)}" aria-label="Avance hacia la meta"></progress>
    <p class="estado ${cls}">${txt}</p>
    ${chanchito(L, C)}
    ${C < N ? `<p class="estado mal">Tu meta no cabe en esta alcancía: tendrás que vaciarla antes de llegar.</p>` : ''}
    ${comoSeCalcula('info-seguimiento', `
      <p>Cada semana el reto pide aₖ monedas y tú echas dₖ. La resta d − a muestra cada semana; para el total se suman las dos hasta esta semana (la ${k + 1}) y se restan.</p>
      ${cuenta([
        `d − a = (${c.resta(g.d, g.a).slice(0, k + 1).map(x => dec(x, 0)).join(', ')})`,
        `Tú: D = ${sumaTexto(g.d.slice(0, k + 1))} = ${g.D[k]}`,
        `Reto: A = ${sumaTexto(g.a.slice(0, k + 1))} = ${g.A[k]}`,
        `<b>D − A = ${g.D[k]} − ${g.A[k]} = ${dec(g.dif, 0)}</b>`,
      ])}
      <p class="chico">Positivo: vas adelante. Negativo: vas atrás.</p>`)}
    ${comoSeCalcula('info-alcancia', cuentaCilindro(C), '¿Cuántas monedas caben?')}
    <div class="botones">
      <button class="mas-uno" data-accion="mas1">+1<small>moneda</small></button>
      <label class="mas-n">Varias<input type="number" id="varias" min="1" max="1000" step="1" value="3" inputmode="numeric"></label>
      <button class="btn" data-accion="varias">Agregar</button>
    </div>
    <ul class="lista">${ultimos.map(([d, i]) => `
      <li><span>+${mon(d.n)} · ${fecha(d.fecha)}</span>
        <button class="btn-icono" data-accion="borrar" data-i="${i}" aria-label="Borrar depósito">×</button></li>`).join('')
      || '<li class="chico">Aún no echas monedas. Toca +1 cuando eches la primera.</li>'}</ul>`;
}

// Chanchito SVG: se llena desde abajo según lo físico (llevo / capacidad), no según la meta
function chanchito(L, C) {
  const lleno = Math.min(1, C ? L / C : 1), nivel = 92 - 74 * lleno; // la guata va de y = 92 (vacía) a y = 18 (llena)
  const cuerpo = '<path d="M22 54C22 30 42 18 68 18C76 18 83 19 90 22L104 12L105 31C111 36 115 42 117 48L128 50V68L116 71C112 78 107 83 101 86V96H87V91C81 92 74 92 68 92C63 92 58 92 53 91V96H39V85C28 78 22 67 22 54Z"/>';
  return `<div class="chanchito">
    <svg viewBox="0 0 136 104" role="img" aria-label="Alcancía llena al ${dec(lleno * 100, 0)} %">
      <clipPath id="cuerpo">${cuerpo}</clipPath>
      <g class="vacio">${cuerpo}</g>
      <rect class="lleno" x="0" width="136" y="${nivel}" height="${L ? 96 - nivel : 0}" clip-path="url(#cuerpo)"/>
      <g class="borde">${cuerpo}<path d="M22 52C12 52 10 42 17 40M58 26H80"/></g>
      <circle class="ojo" cx="102" cy="46" r="3"/>
    </svg>
    <p>En tu alcancía caben <b>${mon(C)}</b> (${pesos(c.aPesos(C))}). Va llena al <b>${dec(lleno * 100, 0)} %</b>.</p>
  </div>`;
}

function cuentaCilindro(C) {
  const { diametro, alto, f } = alcancia(), V = c.volumenCilindro(diametro, alto);
  return `
      <p>La moneda y la alcancía son cilindros: V = π·r²·h. El factor f descuenta los huecos entre monedas; 0,6 es un supuesto que puedes cambiar en Configurar.</p>
      ${cuenta([
        `V moneda = π·1,3²·0,16 ≈ ${dec(c.V_MONEDA, 3)} cm³`,
        `V alcancía = π·${dec(diametro / 2, 2)}²·${dec(alto, 2)} ≈ ${dec(V)} cm³`,
        `<b>C = ⌊f · V alcancía / V moneda⌋ = ⌊${dec(f, 2)}·${dec(V)} / ${dec(c.V_MONEDA, 3)}⌋ = ${miles(C)}</b>`,
      ])}`;
}

// Tarjeta Reto: la sucesión, cuántas semanas, el total y la semana más cara
function pintarReto() {
  const r = s.reto, N = s.N, a = retoActual(), n = a.length, total = c.suma(a);
  let lineas;
  if (r.tipo === 'parejo') lineas = [
    `S(t) = 500·m·t = ${miles(c.aPesos(r.m))}·t`,
    `t = M / (500·m) = ${miles(c.aPesos(N))} / ${miles(c.aPesos(r.m))} ≈ ${dec(N / r.m, 2)}`,
    `En monedas: t = N ÷ m = ${N} ÷ ${r.m} ≈ ${dec(N / r.m, 2)} → ${n} semanas`];
  else if (r.tipo === 'escalera') lineas = [
    `1 + 2 + … + n = n(n + 1) / 2 ≥ ${N}  →  n² + n − ${2 * N} = 0`,
    `n = (−1 + √(1 + 8·${N})) / 2 ≈ ${dec((-1 + Math.sqrt(1 + 8 * N)) / 2, 2)} → ${n} semanas`];
  else lineas = [
    `Sₙ = n/2 · (2a₁ + (n − 1)·d) = N`,
    `d = (2·${N}/${r.n} − 2·${r.a1}) / ${r.n - 1} ≈ ${dec(c.aumentoConPlazo(N, r.n, r.a1), 2)} → d′ = ⌈d⌉ = ${(a[1] ?? a[0]) - a[0]}`];
  return `
    <h2>Reto ${NOMBRES[r.tipo]}</h2>
    <p>${sumaTexto(a)}</p>
    <p class="chico">${n} semanas · total ${mon(total)} (${pesos(c.aPesos(total))}) · semana más cara: ${mon(Math.max(...a))}</p>
    ${total > N ? `<p class="chico">Son ${mon(total - N)} más que tu meta.</p>` : ''}
    ${comoSeCalcula('info-reto', `${cuenta(lineas)}<p class="chico">Se redondea hacia arriba para llegar a la meta con monedas enteras.</p>`)}`;
}

// Tarjeta Proyección: recta de mínimos cuadrados, fecha estimada y gráfico
function pintarProyeccion() {
  const N = s.N, L = llevo(), pts = c.puntosDiarios(s.depositos, s.inicio), p = c.proyeccion(pts, N);
  if (L >= N) return `<h2>Proyección</h2><p>Juntaste ${mon(L)}. ¡Meta cumplida!</p>`;
  if (p.estado === 'pocos' || p.estado === 'sin-ritmo')
    return '<h2>Proyección</h2><p class="chico">Echa monedas en 3 días distintos para ver cuándo llegas a tu meta.</p>';
  const lista = pts.length <= 4 ? pts.map(q => `(${q})`).join(', ') : `${pts.slice(0, 3).map(q => `(${q})`).join(', ')}, …, (${pts.at(-1)})`;
  const lineas = [
    `Puntos (día, monedas): ${lista}`,
    `n = ${p.n} · Σx = ${miles(p.sx)} · Σy = ${miles(p.sy)} · Σxy = ${miles(p.sxy)} · Σx² = ${miles(p.sxx)}`,
    `<b>m = (n·Σxy − Σx·Σy) / (n·Σx² − (Σx)²) ≈ ${dec(p.m, 3)}</b> monedas por día`,
    `<b>b = (Σy − m·Σx) / n ≈ ${dec(p.b, 2)}</b>`,
  ];
  if (p.estado === 'estimada') lineas.push(`m·x + b = ${N}  →  x = (${N} − (${dec(p.b, 2)})) / ${dec(p.m, 3)} ≈ ${dec(p.xMeta)} → día ${p.diaMeta}`);
  // La alcancía se llena cuando la misma recta llega a C
  const C = cabenMonedas(), llena = c.proyeccion(pts, C);
  const llenado = L >= C ? 'Tu alcancía ya está llena.'
    : llena.estado === 'estimada' ? `Tu alcancía se llena aprox. el <b>${fechaLarga(c.fechaDelDia(s.inicio, llena.diaMeta))}</b>` : '';
  if (llena.estado === 'estimada') lineas.push(`Alcancía llena: x = (${C} − (${dec(p.b, 2)})) / ${dec(p.m, 3)} ≈ ${dec(llena.xMeta)} → día ${llena.diaMeta}`);
  const titular = p.estado === 'estimada'
    ? `Llegas aprox. el <b>${fechaLarga(c.fechaDelDia(s.inicio, p.diaMeta))}</b>`
    : 'Con 2 días el ritmo es preliminar: falta un día más para estimar la fecha.';
  return `
    <h2>Proyección</h2>
    <p>${titular}</p>
    ${llenado && `<p>${llenado}</p>`}
    <p class="chico">Tu ritmo: ${dec(p.ritmoSemanal)} monedas por semana · te faltan ${mon(N - L)}</p>
    ${grafico(pts, p, N, C)}
    ${comoSeCalcula('info-proyeccion', `
      <p>x = días desde que partiste, y = monedas acumuladas. La recta que mejor pasa por los puntos es y = m·x + b.</p>
      ${cuenta(lineas)}`)}`;
}

// Gráfico SVG: puntos, recta y = m·x + b, meta N punteada y capacidad C si es menor que la meta. La escala a pantalla también es lineal.
function grafico(pts, p, N, C) {
  const W = 320, H = 200, izq = 34, abajo = 20, arriba = 8, der = 8;
  const xMax = Math.max(p.diaMeta ?? 0, pts.at(-1)[0], 1), yMax = Math.max(N, pts.at(-1)[1]);
  const X = x => izq + x / xMax * (W - izq - der);
  const Y = y => H - abajo - y / yMax * (H - abajo - arriba);
  const x0 = Math.max(0, -p.b / p.m), x1 = p.diaMeta ?? pts.at(-1)[0];
  return `<svg class="grafico" viewBox="0 0 ${W} ${H}" role="img" aria-label="Monedas acumuladas por día y recta de proyección">
    <path class="eje" d="M${izq} ${arriba}V${H - abajo}H${W - der}"/>
    <line class="meta" x1="${izq}" x2="${W - der}" y1="${Y(N)}" y2="${Y(N)}"/>
    ${C < N ? `<line class="tope" x1="${izq}" x2="${W - der}" y1="${Y(C)}" y2="${Y(C)}"/>
    <text x="${W - der}" y="${Y(C) - 4}" text-anchor="end">alcancía llena: ${C}</text>` : ''}
    <line class="recta" x1="${X(x0)}" y1="${Y(p.m * x0 + p.b)}" x2="${X(x1)}" y2="${Y(p.m * x1 + p.b)}"/>
    ${pts.map(([x, y]) => `<circle cx="${X(x)}" cy="${Y(y)}" r="3"/>`).join('')}
    <text x="${izq - 4}" y="${Y(N) + 4}" text-anchor="end">${N}</text>
    <text x="${izq - 4}" y="${H - abajo}" text-anchor="end">0</text>
    <text x="${izq}" y="${H - 4}">día 0</text>
    <text x="${W - der}" y="${H - 4}" text-anchor="end">día ${xMax}</text>
  </svg>`;
}

// Pinta todo. Sin meta guardada (primera visita) solo se ve Configurar.
function pintar() {
  document.body.classList.toggle('nuevo', !s.N);
  if (!s.N) return;
  const abiertos = [...document.querySelectorAll('details[open]')].map(d => d.id); // repintar no cierra los ⓘ
  $('#alcancia').innerHTML = pintarAlcancia();
  $('#reto').innerHTML = pintarReto();
  $('#proyeccion').innerHTML = pintarProyeccion();
  for (const id of abiertos) if (id) document.getElementById(id).open = true;
}

// Formulario Configurar: muestra lo guardado y lo convierte en monedas al escribir
function llenarFormulario() {
  if (!s.N) return;
  form.pesos.value = c.aPesos(s.N);
  form.tipo.value = s.reto.tipo;
  for (const k of ['m', 'n', 'a1']) form[k].value = s.reto[k];
  for (const k of ['diametro', 'alto', 'f']) form[k].value = alcancia()[k];
}
const equivale = () => { form.equivale.value = `Equivale a ${mon(c.aMonedas(Number(form.pesos.value) || 0))} de $500`; };

// Datos de ejemplo: la alcancía partió hace 8 semanas, con los depósitos de c.EJEMPLO
function cargarEjemplo() {
  const E = c.EJEMPLO, inicio = c.fechaDelDia(new Date(), -E.hoy);
  s = {
    N: E.N, reto: { tipo: E.tipo, m: 4, n: 10, a1: 1 }, alcancia: c.ALCANCIA, inicio: inicio.toISOString(),
    depositos: E.dias.map(([x, n]) => ({ fecha: new Date(c.fechaDelDia(inicio, x).setHours(12)).toISOString(), n })),
  };
  llenarFormulario(); guardar();
}

const agregar = n => { if (n >= 1) { s.depositos.push({ fecha: new Date().toISOString(), n }); guardar(); } };
const acciones = {
  mas1: () => agregar(1),
  varias: () => agregar(Math.floor($('#varias').value)),
  borrar: b => { if (confirm('¿Borrar este depósito?')) { s.depositos.splice(b.dataset.i, 1); guardar(); } },
  ejemplo: cargarEjemplo,
  'borrar-todo': () => {
    if (!confirm('¿Borrar la meta y todos los depósitos? No se puede deshacer.')) return;
    localStorage.removeItem(CLAVE); s = {}; form.reset(); equivale(); pintar();
  },
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-accion]');
  if (b) acciones[b.dataset.accion](b);
});
form.addEventListener('input', equivale);
form.addEventListener('submit', e => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(form));
  // Cambiar la meta o el reto conserva los depósitos; la primera vez parte la alcancía hoy
  s = { inicio: new Date().toISOString(), depositos: [], ...s,
    N: c.aMonedas(Number(f.pesos)), reto: { tipo: f.tipo, m: +f.m, n: +f.n, a1: +f.a1 },
    alcancia: { diametro: +f.diametro, alto: +f.alto, f: +f.f } };
  guardar();
  $('#alcancia').scrollIntoView({ behavior: 'smooth' });
});

if (new URLSearchParams(location.search).has('ejemplo')) { // ?ejemplo para la demo y las capturas
  cargarEjemplo();
  history.replaceState(null, '', location.pathname); // sin esto, recargar volvería a pisar los datos
}
llenarFormulario(); equivale(); pintar();
navigator.serviceWorker?.register('sw.js');
