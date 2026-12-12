// app.js: estado en localStorage, pestañas, dibujo y botones. La matemática está en calculos.js.
import * as c from './calculos.js';
import { leerCopia } from './copia.js';

const CLAVE = 'moneda-a-moneda';
const PESTANAS = ['alcancia', 'reto', 'proyeccion', 'ajustes'];
const TITULO = document.title;
const NOMBRES = { parejo: 'Parejo', escalera: 'Escalera', plazo: 'Con plazo' };
const $ = sel => document.querySelector(sel);
const form = $('#configurar');

// Estado: { N, reto: {tipo, m, n, a1, desde}, alcancia: {diametro, alto, f, volumen?}, inicio, depositos: [{fecha, n}], ejemplo,
//   sacadas: monedas que ya sacaste de la alcancía sin cambiar de meta, anteriores: [{monedas, hasta}] de las alcancías ya abiertas }
let s = cargar();
function cargar() {
  try {
    const g = JSON.parse(localStorage.getItem(CLAVE)) ?? {};
    if (g.reto) for (const [k, v] of Object.entries({ m: 4, n: 10, a1: 1 })) g.reto[k] ||= v; // un 0 guardado por una versión vieja dejaba la app en blanco
    return g;
  } catch { return {}; }
}
const guardar = () => { localStorage.setItem(CLAVE, JSON.stringify(s)); llenarFormulario(); pintar(); };

// Formato chileno: 100.000, “3 monedas”, 0,643
const miles = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const pesos = n => '$' + miles(n);
const mon = n => `${miles(n)} moneda${n === 1 ? '' : 's'}`;
const sem = n => `${miles(n)} semana${n === 1 ? '' : 's'}`;
const dec = (x, d = 1) => miles(String(Number(x.toFixed(d))).replace('.', ',')).replace('-', '−');
const fecha = (f, forma = { day: 'numeric', month: 'long' }) => new Date(f).toLocaleDateString('es-CL', forma);
const fechaLarga = f => fecha(f, { day: 'numeric', month: 'long', year: 'numeric' });
const fechaCorta = f => fecha(f, { day: 'numeric', month: 'short', year: 'numeric' });
const isoDia = f => { const d = new Date(f); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(x => String(x).padStart(2, '0')).join('-'); };
const sumaTexto = v => (v.length <= 6 ? v.map(miles).join(' + ') : `${v.slice(0, 3).map(miles).join(' + ')} + … + ${miles(v.at(-1))}`);
const icono = id => `<svg class="ic" aria-hidden="true"><use href="#i-${id}"/></svg>`;
const cuenta = lineas => `<div class="cuenta">${lineas.map(l => `<p>${l}</p>`).join('')}</div>`;
// Qué es cada letra: va en cada cuenta, porque d o n no significan lo mismo en todas
const letras = pares => `<p class="chico"><b>Qué significa cada letra o símbolo</b></p><dl class="letras">${pares.map(([l, q]) => `<div><dt>${l}</dt><dd>${q}</dd></div>`).join('')}</dl>`;
const comoSeCalcula = (id, html) => `<div class="tarjeta cuentas"><details id="${id}"><summary>¿Cómo se calcula?</summary><div>${html}</div></details></div>`;

const zoom = () => parseFloat(getComputedStyle(document.documentElement).fontSize) / 16; // 1 con la letra normal: los gráficos le hacen espacio

// Datos derivados del estado
const llevo = () => c.suma(s.depositos.map(d => d.n));
const adentro = () => Math.max(0, llevo() - (s.sacadas ?? 0)); // lo que hay hoy en la alcancía
const alcancia = () => s.alcancia ?? c.ALCANCIA; // los datos guardados por versiones viejas no la traen
const caben = a => c.monedasEnVolumen(c.volumenAlcancia(a), a.f);
const desde = () => s.reto.desde ?? s.inicio; // cuándo partió el reto actual
const base = () => c.separarDepositos(s.depositos, desde()).base; // monedas que ya estaban cuando partió
const retoActual = () => c.reto(s.reto, Math.max(1, s.N - base()));
// Vectores d y a hasta la semana actual k (k = 0 es la semana 1), con sus acumulados D y A
function seguimiento() {
  const reto = retoActual();
  const k = Math.floor(c.diaDesde(desde(), new Date()) / 7);
  const semanas = Math.max(reto.length, k + 1);
  const a = reto.concat(Array(semanas - reto.length).fill(0));
  const d = c.vectorSemanal(c.separarDepositos(s.depositos, desde()).delReto, desde(), semanas);
  const D = c.acumulados(d), A = c.acumulados(a);
  return { d, a, D, A, k, n: reto.length, dif: D[k] - A[k] };
}

// ── Pestaña Alcancía: los elementos ya están en index.html, aquí solo cambian sus valores ──
function pintarAlcancia() {
  const N = s.N, L = llevo(), g = seguimiento(), k = g.k, C = caben(alcancia()), listo = L >= N;
  const dentro = adentro(), lleno = Math.min(1, C ? dentro / C : 1), pct = dec(lleno * 100, 0);
  $('#total').textContent = pesos(c.aPesos(L));
  $('#avance').innerHTML = `<b>${miles(L)}</b> de ${mon(N)} (${pesos(c.aPesos(N))}) · ${Math.min(100, Math.floor(L / N * 100))}\u00a0%`;
  $('#barra').max = N; $('#barra').value = Math.min(L, N);

  // Lo que toca esta semana: aₖ, y lo que ya se echó: dₖ
  const toca = g.a[k], van = g.d[k];
  $('#semana').innerHTML = listo ? 'Ya puedes abrir tu alcancía.'
    : k >= g.n ? `El reto ya terminó. Te faltan <b>${mon(N - L)}</b> para tu meta.`
    : van >= toca ? `Semana lista: te tocaba${toca === 1 ? '' : 'n'} <b>${miles(toca)}</b> y llevas <b>${miles(van)}</b>.`
    : toca === 1 ? 'Esta semana te falta la moneda del reto.'
    : `Esta semana llevas <b>${miles(van)}</b> de las <b>${miles(toca)}</b> del reto.`;
  $('#monedas').innerHTML = listo || k >= g.n || toca > 20 ? '' : Array.from({ length: toca }, (_, i) => `<i${i < van ? ' class="echada"' : ''}></i>`).join('');

  // Chanchito: se llena desde abajo según lo físico (lo que hay adentro / capacidad), no según la meta. El hueco va de y = 80 a y = 30; con una moneda ya se ve algo
  $('#nivel').style.transform = `translateY(${dentro ? 76 - 46 * lleno : 100}px)`;
  $('#chanchito').classList.toggle('contento', listo);
  $('#chanchito').setAttribute('aria-label', `Alcancía llena al ${pct} %`);
  $('#caben').innerHTML = `Caben <b>${mon(C)}</b> y va llena al <b>${pct}\u00a0%</b>.${listo ? '' : lleno === 1 ? ' Ya no caben más: ábrela y sigue con tu meta.' : C < N - (s.sacadas ?? 0) ? ' Tu meta no cabe: tendrás que vaciarla antes de llegar.' : ''}`;
  $('#abrir').hidden = !dentro;

  const [cls, ico, txt] = listo ? ['bien', 'bien', `¡Llegaste a tu meta! <button type="button" data-accion="abrir">Abrir la alcancía y empezar otra</button>`] : {
    adelante: ['bien', 'sube', `Vas ${mon(g.dif)} adelante del reto`],
    'al-dia': ['bien', 'bien', 'Vas al día con el reto'],
    semana: ['', 'reloj', `Te falta${g.dif === -1 ? '' : 'n'} ${mon(-g.dif)} para ponerte al día. Tienes hasta el ${fecha(c.fechaDelDia(desde(), k * 7 + 6))}.`],
    atras: ['mal', 'baja', `Vas ${mon(-g.dif)} atrás del reto`],
  }[c.estadoReto(g.D, g.A, k)];
  $('#estado').className = `estado ${cls}`;
  $('#estado').innerHTML = icono(ico) + `<span>${txt}</span>`;

  const filas = s.depositos.map((d, i) => `<li><span>${mon(d.n)} · ${fecha(d.fecha)}</span>
    <button type="button" class="btn-icono" data-accion="borrar" data-i="${i}" aria-label="Borrar ${mon(d.n)} del ${fecha(d.fecha)}">${icono('cerrar')}</button></li>`).reverse();
  $('#ultimos').innerHTML = filas.slice(0, 3).join('') || '<li class="chico">Aún no echas monedas. Toca +1 cuando eches la primera.</li>';
  $('#historial').hidden = filas.length <= 3;
  $('#historial-titulo').textContent = `Ver ${miles(filas.length - 3)} más`;
  $('#todos').innerHTML = filas.slice(3).join('');
  const antes = s.anteriores ?? [];
  $('#anteriores').hidden = !antes.length;
  $('#anteriores ul').innerHTML = antes.map(x => `<li>${mon(x.monedas)} (${pesos(c.aPesos(x.monedas))}) · ${fechaCorta(x.hasta)}</li>`).reverse().join('');

  $('#cuenta-seguimiento').innerHTML = `
    <p>Cada semana el reto pide aₖ monedas y tú echas dₖ. La resta d − a muestra cada semana; para el total se suman las dos hasta esta semana (la ${k + 1}) y se restan.</p>
    ${cuenta([
      `d − a = (${c.resta(g.d, g.a).slice(0, k + 1).map(x => dec(x, 0)).join(', ')})`,
      `Tú: D = ${sumaTexto(g.d.slice(0, k + 1))} = ${miles(g.D[k])}`,
      `Reto: A = ${sumaTexto(g.a.slice(0, k + 1))} = ${miles(g.A[k])}`,
      `<b>D − A = ${miles(g.D[k])} − ${miles(g.A[k])} = ${dec(g.dif, 0)}</b>`,
    ])}
    <p class="chico">Positivo: vas adelante. Negativo: vas atrás del reto; si es solo por esta semana, todavía hay plazo.</p>
    ${letras([
      ['k', `el número de la semana; ahora es la ${k + 1}. Va chica y abajo para decir de qué semana se habla`],
      ['dₖ', 'las monedas que echaste en la semana k'],
      ['aₖ', 'las monedas que pide el reto en la semana k'],
      ['d, a', 'la lista completa, semana por semana (son vectores)'],
      ['D, A', 'las sumas hasta esta semana: lo que echaste y lo que pidió el reto'],
    ])}`;
  $('#cuenta-alcancia').innerHTML = cuentaCilindro(C);
}

function cuentaCilindro(C) {
  const { diametro, alto, f, volumen } = alcancia(), V = dec(c.volumenAlcancia(alcancia()));
  return `
    <p>${volumen ? 'La moneda es un cilindro: V = π·r²·h. El volumen de la alcancía es el que anotaste.' : 'La moneda y la alcancía son cilindros: V = π·r²·h.'} El factor f descuenta los huecos entre monedas; 0,6 es un supuesto que puedes cambiar en Ajustes.</p>
    ${cuenta([
      `V moneda = π·1,3²·0,16 ≈ ${dec(c.V_MONEDA, 3)} cm³`,
      volumen ? `V alcancía = ${V} cm³` : `V alcancía = π·${dec(diametro / 2, 2)}²·${dec(alto, 2)} ≈ ${V} cm³`,
      `<b>C = ⌊f · V alcancía / V moneda⌋ = ⌊${dec(f, 2)}·${V} / ${dec(c.V_MONEDA, 3)}⌋ = ${mon(C)} (${pesos(c.aPesos(C))})</b>`,
    ])}
    ${letras([
      ['V', 'volumen: el espacio que ocupa, en cm³'],
      ['π', 'el número pi, cerca de 3,1416'],
      ['r', 'el radio: la mitad del diámetro, en cm'],
      ['h', 'el alto; en la moneda, su espesor'],
      ['f', 'factor de llenado: la parte del espacio que ocupan las monedas'],
      ['C', 'capacidad: cuántas monedas caben'],
      ['⌊ ⌋', 'redondear hacia abajo: una moneda que no cabe entera, no cabe'],
      ['≈', 'aproximadamente: el número está redondeado'],
    ])}`;
}

// ── Pestaña Reto: la sucesión dibujada, cuántas semanas, el total y la semana más cara ──
function pintarReto() {
  const r = s.reto, B = base(), N = Math.max(1, s.N - B), g = seguimiento(), a = g.a.slice(0, g.n), n = g.n, total = c.suma(a);
  const lineas = B ? [`N = ${miles(s.N)} − ${miles(B)} que ya tenías = ${miles(N)}`] : [];
  if (r.tipo === 'parejo') lineas.push(
    `S(t) = 500·m·t = ${miles(c.aPesos(r.m))}·t`,
    `t = M / (500·m) = ${miles(c.aPesos(N))} / ${miles(c.aPesos(r.m))} ≈ ${dec(N / r.m, 2)}`,
    `En monedas: t = N ÷ m = ${miles(N)} ÷ ${miles(r.m)} ≈ ${dec(N / r.m, 2)} → ${sem(n)}`);
  else if (r.tipo === 'escalera') lineas.push(
    `1 + 2 + … + n = n(n + 1) / 2 ≥ ${miles(N)}  →  n² + n − ${miles(2 * N)} = 0`,
    `n = (−1 + √(1 + 8·${miles(N)})) / 2 ≈ ${dec((-1 + Math.sqrt(1 + 8 * N)) / 2, 2)} → ${sem(n)}`);
  else lineas.push(
    `Sₙ = n/2 · (2a₁ + (n − 1)·d) = N`,
    `d = (2·${miles(N)}/${r.n} − 2·${r.a1}) / ${r.n - 1} ≈ ${dec(c.aumentoConPlazo(N, r.n, r.a1), 2)} → d′ = ⌈d⌉ = ${(a[1] ?? a[0]) - a[0]}`);
  const meta = ['N', B ? 'las monedas que te faltaban al partir este reto' : 'la meta en monedas'];
  const leyenda = {
    parejo: [['m', 'las monedas que guardas cada semana'], ['t', 'el tiempo, en semanas'], ['S(t)', 'los pesos juntados después de t semanas'],
      ['M', `${B ? 'lo que te faltaba' : 'la meta'} en pesos`], meta],
    escalera: [['n', 'cuántas semanas dura el reto'], ['n²', 'n multiplicado por sí mismo'], meta, ['√', 'raíz cuadrada'], ['≥', 'mayor o igual que']],
    plazo: [['n', 'cuántas semanas dura el reto'], ['a₁', 'las monedas de la primera semana'], ['d', 'cuántas monedas más pide cada semana'],
      ['d′', 'ese aumento en monedas enteras'], ['Sₙ', 'la suma de las n semanas'], meta, ['⌈ ⌉', 'redondear hacia arriba']],
  }[r.tipo];
  return `
    <div class="tarjeta">
      <h2>Reto ${NOMBRES[r.tipo].toLowerCase()}</h2>
      <p>Dura <b>${sem(n)}</b> y la semana más cara pide <b>${mon(a.reduce((x, y) => Math.max(x, y)))}</b>.</p>
      ${graficoReto(g)}
      <p class="leyenda"><span><i class="pedido"></i>Pide el reto</span><span><i class="echado"></i>Echaste</span></p>
      <p class="chico">${sumaTexto(a)} = ${miles(total)} (${pesos(c.aPesos(total))}).${total > N ? ` Son ${mon(total - N)} más que ${B ? 'lo que te faltaba' : 'tu meta'}.` : ''}${B ? ` Este reto partió el ${fecha(desde())}, cuando ya tenías ${mon(B)}.` : ''}</p>
    </div>
    ${comoSeCalcula('info-reto', `${cuenta(lineas)}<p class="chico">Se redondea hacia arriba para llegar a la meta con monedas enteras.</p>${letras([...leyenda, ['≈', 'aproximadamente: el número está redondeado']])}`)}`;
}

// Barras: los vectores a (contorno) y d (relleno), hasta 12 semanas alrededor de la actual (menos si la letra es grande)
function graficoReto({ a, d, k }) {
  const z = zoom(), W = 320, H = 128 + 42 * z, abajo = 24 * z, arriba = 18 * z, VER = Math.max(5, Math.floor(12 / z));
  const de = Math.max(0, Math.min(k - Math.round(VER * .6), a.length - VER)), ver = [...a.keys()].slice(de, de + VER);
  const paso = W / Math.max(ver.length, 6), ancho = paso * .72;
  const yMax = Math.max(1, ...ver.map(i => Math.max(a[i], d[i])));
  const alto = y => y / yMax * (H - abajo - arriba);
  // Sobre la barra: lo echado en las semanas pasadas, lo pedido en las que vienen y “echado/pedido” en la actual
  const numero = i => (i > k ? a[i] : i < k || `${d[i]}/${a[i]}`.length > 4 ? d[i] : `${d[i]}/${a[i]}`);
  const barra = (cls, x, y, w) => (y ? `<rect class="${cls}" x="${x}" y="${H - abajo - alto(y)}" width="${w}" height="${alto(y)}" rx="3"/>` : '');
  return `<svg class="grafico" viewBox="0 0 ${W} ${H}" role="img" aria-label="Monedas por semana: esta es la semana ${k + 1}, el reto pide ${a[k]} y echaste ${d[k]}">
    ${ver.map((i, j) => { const x = j * paso + (paso - ancho) / 2, cx = x + ancho / 2; return `
      ${barra('echado', x, d[i], ancho)}${barra('pedido', x, a[i], ancho)}
      <text x="${cx}" y="${H - abajo - alto(Math.max(a[i], d[i])) - 5}" text-anchor="middle"${i > k ? '' : ' class="fuerte"'}>${numero(i)}</text>
      ${i === k ? `<rect class="ahora" x="${cx - 12 * z}" y="${H - 19 * z}" width="${24 * z}" height="${19 * z}" rx="${9 * z}"/>` : ''}<text x="${cx}" y="${H - 5 * z}" text-anchor="middle">${i + 1}</text>`; }).join('')}
    <path class="eje" d="M0 ${H - abajo}H${W}"/>
  </svg>`;
}

// Qué tan firme es la fecha: clase, ícono y texto
const FIRMEZA = {
  pocos: ['', 'reloj', 'Estimación con pocos datos: se afina con más días de depósitos'],
  estable: ['', 'bien', 'Tu ritmo es estable'],
  irregular: ['mal', 'proyeccion', 'Tu ritmo es irregular, la fecha puede moverse'],
};

// ── Pestaña Proyección: recta de mínimos cuadrados, fecha estimada y gráfico ──
const LEJOS = 3650; // más de 10 años: la fecha exacta no dice nada útil
function pintarProyeccion() {
  const N = s.N, L = llevo(), pts = c.puntosDiarios(s.depositos, s.inicio), p = c.proyeccion(pts, N);
  const simple = (titulo, txt) => `<div class="tarjeta"><h2>${titulo}</h2><p>${txt}</p></div>`;
  if (L >= N) return simple('¡Meta cumplida!', `Juntaste ${mon(L)}, ${pesos(c.aPesos(L))}.`);
  if (p.estado === 'pocos' || p.estado === 'sin-ritmo') {
    const faltan = Math.max(1, 3 - pts.length);
    return simple('¿Cuándo llegas?', `Echa monedas en 3 días distintos y aquí verás la fecha. Te falta${faltan === 1 ? '' : 'n'} ${faltan} día${faltan === 1 ? '' : 's'}.</p><p class="monedas" aria-hidden="true">${[0, 1, 2].map(i => `<i${i < 3 - faltan ? ' class="echada"' : ''}></i>`).join('')}`);
  }
  const abreviar = (v, sep) => (v.length <= 4 ? v : [...v.slice(0, 3), '…', v.at(-1)]).join(sep), lista = abreviar(pts.map(q => `(${q.map(miles).join(', ')})`), ', ');
  const lineas = [
    `Puntos (día, monedas): ${lista}`,
    `n = ${p.n} · Σx = ${miles(p.sx)} · Σy = ${miles(p.sy)} · Σxy = ${miles(p.sxy)} · Σx² = ${miles(p.sxx)}`,
    `<b>m = (n·Σxy − Σx·Σy) / (n·Σx² − (Σx)²) ≈ ${dec(p.m, 3)}</b> monedas por día`,
    `<b>b = (Σy − m·Σx) / n ≈ ${dec(p.b, 2)}</b>`,
  ];
  const despeje = (meta, q) => `x = (${miles(meta)} − ${p.b < 0 ? `(${dec(p.b, 2)})` : dec(p.b, 2)}) / ${dec(p.m, 3)} ≈ ${dec(q.xMeta)} → día ${miles(q.diaMeta)}`;
  // La alcancía se llena cuando la misma recta llega a C (más lo que ya se sacó al abrirla)
  const sacadas = s.sacadas ?? 0, C = caben(alcancia()) + sacadas, llena = c.proyeccion(pts, C), cuando = q => fechaLarga(c.fechaDelDia(s.inicio, q.diaMeta));
  let titular = 'Falta un día más de depósitos para estimar la fecha', llenado = '', aviso = '', distancias = '';
  if (p.estado === 'estimada') {
    titular = p.diaMeta > LEJOS ? 'A este ritmo faltan más de 10 años' : cuando(p);
    lineas.push(`m·x + b = ${miles(N)}  →  ${despeje(N, p)}`, `Alcancía llena${sacadas ? ` (caben ${miles(C - sacadas)} más las ${miles(sacadas)} que ya sacaste)` : ''}: ${despeje(C, llena)}`);
    const { d, max, r2 } = c.dispersion(pts, p), firme = c.fiabilidad(pts, r2), [cls, ico, txt] = FIRMEZA[firme];
    aviso = `<p class="estado firmeza ${cls}">${icono(ico)}<span>${txt}</span></p>`;
    distancias = `
      <p>¿Qué tan firme es la fecha? La distancia dᵢ dice cuántas monedas sobre (+) o bajo (−) la recta quedó cada punto.</p>
      ${cuenta([
        'dᵢ = yᵢ − (m·xᵢ + b)',
        `d = (${abreviar(d.map(x => dec(x, 2)), '; ')})`,
        `La mayor distancia: ${dec(max, 2)} moneda${dec(max, 2) === '1' ? '' : 's'}`,
        `<b>R² = 1 − Σdᵢ² / Σ(yᵢ − ȳ)² ≈ ${dec(r2, 3)}</b>`,
      ])}
      <p class="chico">${firme === 'pocos' ? 'Con menos de 4 días con depósitos, o menos de 7 días entre el primero y el último, no alcanza para saber si el ritmo es estable.'
        : `Mientras más cerca de 1 está R², más cerca de la recta están los puntos. Desde ${dec(c.R_ESTABLE)} decimos que el ritmo es estable.`}</p>`;
    llenado = L >= C ? 'Tu alcancía ya está llena.'
      : llena.diaMeta > LEJOS ? ''
      : C < N ? `Tu meta no cabe en la alcancía: se llena antes, aprox. el <b>${cuando(llena)}</b>.`
      : `Tu meta cabe en la alcancía. Si sigues, se llena aprox. el <b>${cuando(llena)}</b>.`;
  }
  return `
    <div class="tarjeta">
      <h2>¿Cuándo llegas?</h2>
      <p>${p.estado === 'estimada' && p.diaMeta <= LEJOS ? 'Llegas a tu meta aprox. el' : ''}<span class="fecha" style="display:block">${titular}</span></p>
      ${aviso}
      <p>Echas unas <b>${dec(p.ritmoSemanal)} monedas por semana</b> y te faltan <b>${mon(N - L)}</b>.</p>
      ${grafico(pts, p, N, C)}
      ${llenado && `<p class="chico">${llenado}</p>`}
    </div>
    ${comoSeCalcula('info-proyeccion', `
      <p>Cada punto es un día con depósitos: x = días desde que partiste, y = monedas acumuladas. La recta que mejor pasa por los puntos es y = m·x + b.</p>
      ${cuenta(lineas)}${distancias}
      ${letras([
        ['x', 'el día, contado desde que partiste'],
        ['y', 'las monedas acumuladas hasta ese día'],
        ['n', 'cuántos puntos hay'],
        ['Σ', 'suma de todos los puntos: Σx es la suma de todas las x'],
        ['m', 'tu ritmo: monedas por día'],
        ['b', 'la altura de la recta en el día 0'],
        ...(distancias ? [
          ['i', 'el número del punto (1 es el primero). Va chica y abajo: xᵢ, yᵢ y dᵢ son los valores de ese punto'],
          ['dᵢ', 'la distancia del punto i a la recta, en monedas'],
          ['ȳ', 'el promedio de todas las y'],
          ['R²', 'qué tan cerca de la recta están los puntos; lo máximo es 1'],
        ] : []),
        ['≈', 'aproximadamente: el número está redondeado'],
      ])}`)}`;
}

// Gráfico: puntos, recta y = m·x + b, meta N y capacidad C si es menor que la meta. La escala a pantalla también es lineal.
function grafico(pts, p, N, C) {
  const z = zoom(), W = 320, H = 176 + 44 * z, izq = 4, abajo = 22 * z, arriba = 22 * z, der = 6;
  const [xFin, yFin] = pts.at(-1), xMax = Math.max(p.diaMeta ?? 0, xFin, 1), yMax = Math.max(N, yFin);
  const X = x => izq + x / xMax * (W - izq - der);
  const Y = y => H - abajo - y / yMax * (H - abajo - arriba);
  const x0 = Math.max(0, -p.b / p.m), x1 = p.diaMeta ?? xFin;
  const dia = x => fechaCorta(c.fechaDelDia(s.inicio, x)), finalTexto = X(xFin) > 320 - 100 * z;
  return `<svg class="grafico" viewBox="0 0 ${W} ${H}" role="img" aria-label="Monedas acumuladas por día y recta de proyección hasta la meta de ${mon(N)}">
    <path class="eje" d="M${izq} ${arriba}V${H - abajo}H${W - der}"/>
    <line class="meta" x1="${izq}" x2="${W - der}" y1="${Y(N)}" y2="${Y(N)}"/>
    ${C < N ? `<line class="tope" x1="${izq}" x2="${W - der}" y1="${Y(C)}" y2="${Y(C)}"/>` : ''}
    <line class="recta" x1="${X(x0)}" y1="${Y(p.m * x0 + p.b)}" x2="${X(x1)}" y2="${Y(p.m * x1 + p.b)}"/>
    ${pts.map(([x, y]) => `<circle cx="${X(x)}" cy="${Y(y)}" r="3"/>`).join('')}
    ${C < N ? `<text x="${W - der}" y="${Y(C) - 6}" text-anchor="end">Alcancía llena: ${miles(C)}</text>` : ''}
    <text x="${izq}" y="${Y(N) - 7}" class="fuerte">Meta: ${mon(N)}</text>
    <text x="${finalTexto ? X(xFin) : X(xFin) + 24}" y="${finalTexto ? Math.max(Y(yFin) - 12, arriba + 16 * z) : Math.min(Y(yFin) + 4, H - abajo - 6)}" text-anchor="${finalTexto ? 'end' : 'start'}" class="fuerte">Llevas ${miles(yFin)}</text>
    <text x="${izq}" y="${H - 5 * z}">${dia(0)}</text>
    <text x="${W - der}" y="${H - 5 * z}" text-anchor="end">${dia(xMax)}</text>
  </svg>`;
}

// ── Pintar todo. Sin meta guardada (primera visita) solo se ve la configuración ──
function pintar() {
  document.body.classList.toggle('nuevo', !s.N);
  $('#franja').hidden = !s.ejemplo;
  if (s.N) {
    const abiertos = [...document.querySelectorAll('#reto details[open], #proyeccion details[open]')].map(d => d.id); // repintar no cierra las cuentas
    pintarAlcancia();
    $('#reto').innerHTML = pintarReto();
    $('#proyeccion').innerHTML = pintarProyeccion();
    for (const id of abiertos) { const d = document.getElementById(id); if (d) d.open = true; }
  }
  // Apariencia va primero, salvo en la primera visita: ahí lo primero es la meta. Se mueve solo si hace falta, para no perder el foco
  const apariencia = $('#vista');
  if (s.N ? form.previousElementSibling !== apariencia : form.nextElementSibling !== apariencia) form[s.N ? 'before' : 'after'](apariencia);
  mostrarPestana();
}
function mostrarPestana() {
  const pedida = location.hash.slice(1), cual = !s.N ? 'ajustes' : PESTANAS.includes(pedida) ? pedida : 'alcancia';
  for (const id of PESTANAS) {
    $('#' + id).classList.toggle('activa', id === cual);
    const a = $(`.pestanas [href="#${id}"]`);
    if (id === cual) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    if (id === cual) document.title = id === 'alcancia' ? TITULO : `${a.textContent} · ${TITULO}`;
  }
}
const ir = id => { history.replaceState(null, '', location.pathname + (id === 'alcancia' ? '' : '#' + id)); mostrarPestana(); scrollTo(0, 0); };

// ── Configurar: muestra lo guardado y, al escribir, lo que implica cada reto ──
function llenarFormulario() {
  if (s.N) {
    form.pesos.value = c.aPesos(s.N);
    form.tipo.value = s.reto.tipo;
    for (const k of ['m', 'n', 'a1']) form[k].value = s.reto[k];
    for (const k of ['diametro', 'alto', 'f']) form[k].value = alcancia()[k];
    form.porVolumen.checked = !!alcancia().volumen;
    if (alcancia().volumen) form.volumen.value = alcancia().volumen;
  }
  vistaPrevia();
}
function leerFormulario(tipo = form.tipo.value) {
  const N = c.aMonedas(+form.pesos.value || 0), reto = { tipo, m: +form.m.value, n: +form.n.value, a1: +form.a1.value };
  const usa = { parejo: ['m'], escalera: [], plazo: ['n', 'a1'] }[tipo];
  const cambia = !!s.N && (N !== s.N || tipo !== s.reto.tipo || usa.some(k => reto[k] !== s.reto[k]));
  return { N, reto, cambia, porJuntar: N - (!s.N ? 0 : cambia ? llevo() : base()) };
}
// Con “por su volumen” mandan los cm³; las medidas del cilindro se conservan por si se vuelve a ellas
function leerAlcancia() {
  const antes = alcancia(), medidas = { diametro: +form.diametro.value || antes.diametro, alto: +form.alto.value || antes.alto, f: +form.f.value };
  return form.porVolumen.checked ? { ...medidas, volumen: +form.volumen.value } : medidas;
}
function vistaPrevia() {
  form.volumen.disabled = !form.porVolumen.checked; // un campo oculto no puede frenar el envío
  form.diametro.disabled = form.alto.disabled = form.porVolumen.checked;
  form.m.disabled = form.tipo.value !== 'parejo';
  form.n.disabled = form.a1.disabled = form.tipo.value !== 'plazo';
  const ver = { // una frase por reto, con la meta escrita
    parejo: a => `${mon(a[0])} (${pesos(c.aPesos(a[0]))}) por semana, durante ${sem(a.length)}.`,
    escalera: a => `Una más cada semana: ${sem(a.length)}, la última de ${mon(a.at(-1))} (${pesos(c.aPesos(a.at(-1)))}).`,
    plazo: a => `${sem(a.length)}: partes con ${miles(a[0])} y terminas con ${miles(a.at(-1))} (${pesos(c.aPesos(a.at(-1)))}).`,
  };
  for (const tipo in ver) {
    const { reto, porJuntar } = leerFormulario(tipo), ok = porJuntar > 0 && reto.m >= 1 && reto.n >= 2 && reto.n <= 104 && reto.a1 >= 1;
    form['ver-' + tipo].value = ok ? ver[tipo](c.reto(reto, porJuntar)) : '';
  }
  const { N, cambia, porJuntar } = leerFormulario(), L = s.N ? llevo() : 0;
  form.equivale.value = N ? `Son ${mon(N)} de $500.` : 'Escribe un monto de $500 o más.';
  const A = leerAlcancia();
  form.caben.value = `${form.porVolumen.checked ? `${dec(A.volumen)} cm³` : `${dec(A.diametro)} × ${dec(A.alto)} cm`}, caben ${mon(caben(A))}`;
  form.cambio.hidden = !(cambia && L);
  form.cambio.value = porJuntar > 0 ? `El reto nuevo parte hoy y cuenta lo que ya tienes: ${mon(L)}. Quedan ${miles(porJuntar)} por juntar.` : `Con ${mon(L)} ya cumpliste esa meta.`;
}
form.addEventListener('input', vistaPrevia);
form.addEventListener('invalid', e => { for (let d = e.target.closest('details'); d; d = d.parentElement.closest('details')) d.open = true; }, true); // un error no queda escondido
form.addEventListener('submit', e => {
  e.preventDefault();
  const antes = JSON.stringify(s), primera = !s.N, ahora = new Date().toISOString(), { N, reto, cambia } = leerFormulario();
  // Cambiar la meta o el reto conserva los depósitos: el reto nuevo parte hoy
  s = { inicio: ahora, depositos: [], ...s, N,
    reto: { ...reto, desde: primera || cambia ? ahora : desde() },
    alcancia: leerAlcancia() };
  guardar(); ir('alcancia');
  if (primera) navigator.storage?.persist?.(); else avisar('Cambios guardados', antes);
});

// ── Aviso con Deshacer: guarda cómo estaba todo antes del cambio ──
let anterior, reloj;
function avisar(texto, antes) {
  anterior = antes;
  $('#aviso-texto').textContent = texto;
  $('#aviso button').hidden = !antes;
  $('#aviso').classList.add('visible');
  clearTimeout(reloj);
  reloj = setTimeout(() => $('#aviso').classList.remove('visible'), 20000); // 20 s: alcanza para leerlo con calma o con lector de pantalla
}
function agregar(n, f = new Date()) {
  const antes = JSON.stringify(s), faltaba = llevo() < s.N;
  s.reto.desde ??= s.inicio; // si el depósito es anterior al inicio, se corre el inicio pero no el reto
  if (f < new Date(s.inicio)) s.inicio = c.fechaDelDia(f, 0).toISOString();
  s.depositos.push({ fecha: f.toISOString(), n });
  s.depositos.sort((p, q) => new Date(p.fecha) - new Date(q.fecha));
  guardar();
  $('#cae').classList.remove('cayendo'); void $('#cae').getBoundingClientRect(); $('#cae').classList.add('cayendo');
  avisar(`Anotaste ${mon(n)}`, antes);
  if (faltaba && llevo() >= s.N) celebrar();
}
// Lluvia de monedas, una sola vez: al cruzar la meta
function celebrar() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.hasAttribute('data-quieto')) return;
  const lluvia = document.createElement('div');
  lluvia.className = 'lluvia'; lluvia.setAttribute('aria-hidden', 'true');
  lluvia.innerHTML = Array.from({ length: 18 }, (_, i) => `<i style="left: ${(i * 61) % 97}%; animation-delay: ${(i * i * 53) % 700}ms"></i>`).join('');
  document.body.append(lluvia);
  setTimeout(() => lluvia.remove(), 2600);
}

// ── Abrir la alcancía: empezar otra desde cero, o vaciarla y seguir con la misma meta ──
function preguntarAbrir() {
  const n = adentro(), listo = llevo() >= s.N;
  $('#abrir-texto').textContent = `Adentro hay ${mon(n)}: ${pesos(c.aPesos(n))}.`;
  $('[data-accion="abrir-seguir"]').hidden = listo || !n; // con la meta cumplida no hay con qué seguir
  $('#abierta').showModal();
}
function abrirAlcancia(seguir) {
  const antes = JSON.stringify(s), ahora = new Date().toISOString();
  $('#abierta').close();
  if (seguir) s.sacadas = llevo();
  else s = { ...s, anteriores: [...(s.anteriores ?? []), { monedas: llevo(), hasta: ahora }], depositos: [], sacadas: 0, inicio: ahora, reto: { ...s.reto, desde: ahora } };
  guardar();
  if (!seguir) ir('ajustes');
  avisar(seguir ? 'Alcancía vacía. Sigues con tu meta' : 'Alcancía nueva. Elige tu meta', antes);
}

// ── Copia de respaldo: un archivo con todo, para otro teléfono ──
async function guardarCopia() {
  const nombre = `moneda-a-moneda-${isoDia(new Date())}.json`;
  const archivo = new File([JSON.stringify({ app: 'moneda-a-moneda', datos: s })], nombre, { type: 'application/json' });
  if (navigator.canShare?.({ files: [archivo] })) { // en iPhone, la hoja de compartir permite “Guardar en Archivos”
    try { await navigator.share({ files: [archivo] }); return; } catch (error) { if (error.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(archivo); a.download = nombre; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
$('#copia').addEventListener('change', async e => {
  const [archivo] = e.target.files; let nuevo;
  if (!archivo) return;
  try { nuevo = leerCopia(await archivo.text()); } catch { /* se avisa abajo */ }
  e.target.value = ''; // para poder elegir el mismo archivo otra vez
  if (!nuevo) return avisar('Ese archivo no es una copia de Moneda a Moneda');
  if (s.N && !s.ejemplo && !confirm(`¿Reemplazar lo que tienes por la copia, con ${mon(c.suma(nuevo.depositos.map(d => d.n)))}?`)) return;
  const antes = JSON.stringify(s);
  s = nuevo; guardar(); ir('alcancia'); avisar('Copia recuperada', antes);
});

// Al volver a la app pueden haber pasado días, o haberse anotado algo en otra ventana
function releer() {
  const guardado = localStorage.getItem(CLAVE);
  if (cuadro.open) { propio = cargar(); return; }
  if (guardado !== (s.N ? JSON.stringify(s) : null)) { // solo si cambió: así no se pierde lo que estés escribiendo en Ajustes
    s = cargar(); $('#aviso').classList.remove('visible'); llenarFormulario();
  }
  pintar();
}
addEventListener('storage', e => { if (e.key === CLAVE || e.key === null) releer(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) releer(); });

// Datos de ejemplo: la alcancía partió hace 8 semanas, con los depósitos de c.EJEMPLO
function estadoEjemplo() {
  const E = c.EJEMPLO, inicio = c.fechaDelDia(new Date(), -E.hoy);
  return {
    ejemplo: true, N: E.N, reto: { tipo: E.tipo, m: 4, n: 10, a1: 1 }, alcancia: c.ALCANCIA, inicio: inicio.toISOString(),
    depositos: E.dias.map(([x, n]) => ({ fecha: new Date(c.fechaDelDia(inicio, x).setHours(12)).toISOString(), n })),
  };
}
const cargarEjemplo = () => { s = estadoEjemplo(); guardar(); ir('alcancia'); };
function empezarDeNuevo() {
  localStorage.removeItem(CLAVE); s = {}; form.reset();
  $('#aviso').classList.remove('visible');
  llenarFormulario(); pintar(); ir('alcancia');
}

// ── Recorrido: parte solo la primera vez y se repite desde Ajustes. Sin meta propia usa el ejemplo, que nunca se guarda ──
const VISTO = 'moneda-a-moneda-recorrido';
const PASOS = [ // pestaña, qué se ilumina, título y texto. El saludo no ilumina nada
  ['alcancia', null, 'Llena tu alcancía, moneda a moneda', 'Te muestro cómo funciona en seis pasos, con datos de ejemplo.'],
  ['alcancia', '.heroe > div', 'Cuánto llevas', 'Aquí ves cuánto has juntado y cuánto falta para tu meta.'],
  ['alcancia', '.mas-uno', 'Anota cada moneda', 'Cada vez que eches una moneda de $500 a tu alcancía, toca aquí.'],
  ['alcancia', '[data-accion="varias"]', '¿Varias, o de otro día?', 'Agrégalas aquí. Si te equivocas, toca Deshacer.'],
  ['reto', '#reto .grafico', 'Tu reto de la semana', 'En Reto ves cuántas monedas te tocan cada semana. Las barras llenas son las que echaste.'],
  ['proyeccion', '#proyeccion .tarjeta > p', 'Cuándo llegas', 'En Proyección, con 3 días de depósitos, la app calcula la fecha en que llegarías a tu meta.'],
  ['ajustes', '.pestanas [href="#ajustes"]', 'A tu manera', 'En Ajustes cambias la meta, el reto, la medida de tu alcancía, la letra y el modo claro u oscuro.'],
];
const cuadro = $('#recorrido'), foco = $('#foco');
let paso = 0, propio; // propio: el estado real, que vuelve al terminar
function empezarRecorrido(desdePaso) {
  propio = s;
  if (!s.N) s = estadoEjemplo();
  pintar(); foco.hidden = false;
  cuadro.showModal(); mostrarPaso(desdePaso);
}
function mostrarPaso(i) {
  paso = i;
  const [pestana, , titulo, texto] = PASOS[i], ultimo = i === PASOS.length - 1;
  ir(pestana);
  $('#recorrido-dibujo').style.display = i ? 'none' : '';
  $('#recorrido-paso').textContent = i ? `Paso ${i} de ${PASOS.length - 1}` : '';
  $('#recorrido-titulo').textContent = titulo;
  $('#recorrido-texto').textContent = texto;
  $('[data-accion="recorrido-saltar"]').hidden = ultimo;
  $('[data-accion="recorrido-atras"]').hidden = i < 2;
  $('#recorrido-sigue').textContent = !i ? 'Empezar' : !ultimo ? 'Siguiente' : propio.N ? 'Listo' : 'Poner mi meta';
  $('#recorrido-sigue').focus();
  ubicarPaso();
}
// Deja lo iluminado en el espacio libre y el cuadro abajo; si no cabe ahí, el cuadro va arriba
function ubicarPaso() {
  if (!cuadro.open) return;
  const el = PASOS[paso][1] && $(PASOS[paso][1]), alto = cuadro.offsetHeight + 24, libre = innerHeight - alto;
  if (el && !el.closest('.pestanas')) { const q = el.getBoundingClientRect(); scrollBy(0, q.top - Math.max(16, (libre - q.height) / 2)); }
  const r = el ? el.getBoundingClientRect() : { left: -99, top: -99, bottom: 0, width: 0, height: 0 }; // sin nada que iluminar, la luz sale de la pantalla
  const aire = el?.closest('.pestanas') ? 2 : 8;
  cuadro.classList.toggle('arriba', !!el && r.bottom + aire > libre && r.top - aire > alto);
  Object.assign(foco.style, { left: `${r.left - aire}px`, top: `${r.top - aire}px`, width: `${r.width + 2 * aire}px`, height: `${r.height + 2 * aire}px` });
}
cuadro.addEventListener('close', () => { // también con Escape o el botón atrás de Android
  localStorage.setItem(VISTO, '1');
  s = propio; foco.hidden = true;
  pintar(); ir('alcancia');
});
addEventListener('resize', ubicarPaso);

let instalador;
const varias = $('#varias');
const acciones = {
  mas1: () => agregar(1),
  varias: () => { varias.reset(); varias.dia.value = varias.dia.max = isoDia(new Date()); $('#hoja').showModal(); },
  borrar: b => {
    const antes = JSON.stringify(s), [d] = s.depositos.splice(b.dataset.i, 1);
    guardar(); avisar(`Borraste ${mon(d.n)}`, antes);
    $('#aviso button').focus(); // el botón × ya no existe
  },
  deshacer: () => { s = JSON.parse(anterior); $('#aviso').classList.remove('visible'); guardar(); $('.pestanas [aria-current]').focus(); },
  ejemplo: cargarEjemplo,
  'salir-ejemplo': empezarDeNuevo,
  'borrar-todo': () => { if (confirm('¿Borrar la meta y todos los depósitos? No se puede deshacer.')) empezarDeNuevo(); },
  instalar: () => instalador.prompt(),
  abrir: preguntarAbrir,
  'abrir-nueva': () => abrirAlcancia(false),
  'abrir-seguir': () => abrirAlcancia(true),
  'abrir-no': () => $('#abierta').close(),
  'guardar-copia': guardarCopia,
  'recuperar-copia': () => $('#copia').click(),
  recorrido: () => empezarRecorrido(1),
  'recorrido-saltar': () => cuadro.close(),
  'recorrido-atras': () => mostrarPaso(paso - 1),
  'recorrido-sigue': () => (paso === PASOS.length - 1 ? cuadro.close() : mostrarPaso(paso + 1)),
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-accion]');
  if (b) acciones[b.dataset.accion](b);
});
varias.addEventListener('submit', e => {
  if (e.submitter?.value === 'cancelar') return;
  const [y, m, d] = varias.dia.value.split('-').map(Number);
  agregar(+varias.n.value, varias.dia.value === isoDia(new Date()) ? new Date() : new Date(y, m - 1, d, 23, 59));
});
addEventListener('vista', pintar); // cambió la letra o el tema (vista.js)
addEventListener('hashchange', () => { mostrarPestana(); scrollTo(0, 0); });
addEventListener('beforeinstallprompt', e => { e.preventDefault(); instalador = e; $('#instalar').hidden = false; }); // solo Android y Chrome

if (new URLSearchParams(location.search).has('ejemplo')) { // ?ejemplo para la demo y las capturas
  if (!s.N || s.ejemplo || confirm('¿Reemplazar tus datos por los de ejemplo? No se puede deshacer.')) cargarEjemplo();
  history.replaceState(null, '', location.pathname); // sin esto, recargar volvería a pisar los datos
}
llenarFormulario(); pintar();
if (!s.N && !localStorage.getItem(VISTO)) empezarRecorrido(0);
navigator.serviceWorker?.register('sw.js');
