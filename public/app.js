// app.js: pantallas, eventos y guardado en localStorage. Toda la matemática está en calculos.js.
import * as c from './calculos.js';

const CLAVE = 'moneda-a-moneda';
const PANTALLAS = ['inicio', 'depositos', 'reto', 'proyeccion', 'ajustes'];
const NOMBRES = { parejo: 'Parejo', escalera: 'Escalera', plazo: 'Con plazo', libre: 'Ahorro libre' };
const $ = sel => document.querySelector(sel);
const dlg = $('#hoja');

// Estado: { meta: {N, limite}, reto: {tipo, m, n, a1}, inicio, depositos: [{id, fecha, n}], historial: [], tema }
let s = cargar();
let paso = 1, borrador = { N: 200, limite: null, tipo: 'escalera', unidad: 'pesos' };
let actual, temporizador;

function cargar() {
  try { return JSON.parse(localStorage.getItem(CLAVE)) ?? {}; } catch { return {}; }
}
const guardar = () => localStorage.setItem(CLAVE, JSON.stringify(s));

// ── Formato chileno ──
const miles = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const pesos = n => '$' + miles(n);
const mon = n => `${miles(n)} moneda${n === 1 ? '' : 's'}`;
const dec = (x, d = 1) => String(Number(x.toFixed(d))).replace('.', ',').replace('-', '−');
const entero = x => Math.floor(Number(x));
const icono = id => `<svg class="ic" aria-hidden="true"><use href="#${id}"/></svg>`;
const fmtFecha = new Intl.DateTimeFormat('es-CL', { day: 'numeric', month: 'long' });
const fecha = f => {
  const d = new Date(f), t = fmtFecha.format(d);
  return d.getFullYear() === new Date().getFullYear() ? t : `${t} de ${d.getFullYear()}`;
};
const isoDia = f => { const d = new Date(f); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const hoyISO = () => isoDia(new Date());
// 'AAAA-MM-DD' en hora local (new Date('2026-07-11') sería medianoche UTC = el día anterior en Chile)
const diaLocal = str => { const [y, m, d] = str.split('-').map(Number); return new Date(y, m - 1, d); };
const fechaDeInput = str => (str === hoyISO() ? new Date() : new Date(diaLocal(str).setHours(12))).toISOString();
function cuando(iso) {
  const dias = c.diaDesde(iso, new Date());
  const dia = dias === 0 ? 'Hoy' : dias === 1 ? 'Ayer' : new Date(iso).toLocaleDateString('es-CL', { day: 'numeric', month: 'short' });
  return `${dia}, ${new Date(iso).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })}`;
}
const sumaTexto = v => (v.length <= 6 ? v.join(' + ') : `${v.slice(0, 3).join(' + ')} + … + ${v.at(-1)}`);

// ── Datos derivados ──
const llevo = () => c.suma(s.depositos.map(d => d.n));
function retoDe(r, N) {
  if (r.tipo === 'parejo') return c.retoParejo(N, r.m);
  if (r.tipo === 'escalera') return c.retoEscalera(N);
  if (r.tipo === 'plazo') return c.retoConPlazo(N, r.n, r.a1);
  return null;
}
function resumenReto(r, N) {
  const a = retoDe(r, N);
  if (!a) return 'Sin metas semanales: echa cuando puedas.';
  const total = c.suma(a);
  const como = r.tipo === 'parejo' ? `${mon(r.m)} por semana`
    : r.tipo === 'escalera' ? '1, 2, 3… una más cada semana'
    : `parte con ${r.a1} y sube ${(a[1] ?? a[0]) - a[0]} cada semana`;
  const extra = total > N ? ` (${total - N} más que tu meta)` : '';
  return `${como} · ${a.length} semanas · semana más cara: ${mon(Math.max(...a))} · total ${mon(total)}${extra}`;
}
// Vectores d y a hasta la semana actual k (k = 0 es la semana 1), con sus acumulados D y A.
function seguimiento() {
  const reto = retoDe(s.reto, s.meta.N);
  if (!reto) return null;
  const k = Math.floor(c.diaDesde(s.inicio, new Date()) / 7);
  const semanas = Math.max(reto.length, k + 1);
  const a = reto.concat(Array(semanas - reto.length).fill(0));
  const d = c.vectorSemanal(s.depositos, s.inicio, semanas);
  const D = c.acumulados(d), A = c.acumulados(a);
  return { a, d, D, A, k, n: reto.length, dif: D[k] - A[k] };
}
const puntos = () => c.puntosDiarios(s.depositos, s.inicio);

// ── Navegación: una sección por pantalla, el hash dice cuál ──
function mostrar() {
  const pedido = location.hash.slice(1);
  const id = !s.meta ? 'bienvenida' : PANTALLAS.includes(pedido) ? pedido : 'inicio';
  for (const sec of document.querySelectorAll('main > section')) sec.hidden = sec.id !== id;
  document.body.classList.toggle('sin-pestanas', id === 'bienvenida');
  $('#titulo').textContent = $('#' + id).dataset.titulo;
  const pestana = id === 'depositos' ? 'inicio' : id;
  for (const a of document.querySelectorAll('.pestanas a')) {
    if (a.hash === '#' + pestana) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  $('#' + id).innerHTML = pintar[id]();
  if (id === 'bienvenida' && paso === 1) actualizarEquivale($('#bienvenida'));
  if (id !== actual) scrollTo(0, 0);
  actual = id;
}

function aplicarTema() {
  if (s.tema && s.tema !== 'auto') document.documentElement.dataset.tema = s.tema;
  else delete document.documentElement.dataset.tema;
}

// ── Hoja (dialog) ──
const CERRAR = `<button class="btn-icono" value="cancelar" formnovalidate aria-label="Cerrar">${icono('i-cerrar')}</button>`;
function hoja(html, alCerrar) {
  dlg.innerHTML = html;
  dlg.returnValue = '';
  dlg.onclose = () => alCerrar?.(dlg.returnValue, new FormData(dlg.querySelector('form')));
  dlg.showModal();
}
const info = (titulo, cuerpo) => hoja(`<form method="dialog"><div class="entre"><h2>${titulo}</h2>${CERRAR}</div>${cuerpo}<button class="btn principal ancho" value="ok">Entendido</button></form>`);
const confirmar = (titulo, texto, si, alSi) => hoja(`<form method="dialog"><h2>${titulo}</h2><p>${texto}</p>
  <div class="campos"><button class="btn" value="no">Cancelar</button><button class="btn principal" value="si">${si}</button></div></form>`,
  v => v === 'si' && alSi());

function avisar(texto, alDeshacer) {
  $('#aviso-texto').textContent = texto;
  $('#deshacer').hidden = !alDeshacer;
  $('#deshacer').onclick = () => { alDeshacer(); $('#aviso').hidden = true; };
  $('#aviso').hidden = false;
  clearTimeout(temporizador);
  temporizador = setTimeout(() => { $('#aviso').hidden = true; }, 5000);
}

// ── Depósitos ──
const ordenar = () => s.depositos.sort((x, y) => x.fecha.localeCompare(y.fecha));
function agregar(n, fechaISO = new Date().toISOString()) {
  if (!(n >= 1)) return;
  const dep = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), fecha: fechaISO, n };
  s.depositos.push(dep);
  ordenar(); guardar(); mostrar();
  avisar(n === 1 ? 'Moneda agregada' : `${mon(n)} agregadas`, () => {
    s.depositos = s.depositos.filter(d => d.id !== dep.id);
    guardar(); mostrar();
  });
}
const listaDepositos = deps => `<ul class="lista">${deps.map(d => `
  <li><button class="item" data-accion="editar" data-id="${d.id}">
    <span><b>+${mon(d.n)}</b><span class="chico">${cuando(d.fecha)}</span></span>
    <span class="monto">+${pesos(c.aPesos(d.n))}</span>
  </button></li>`).join('')}</ul>`;
const campoFecha = valor => `<label>¿Cuándo?<input type="date" name="fecha" value="${valor}" min="${isoDia(s.inicio)}" max="${hoyISO()}" required></label>`;

// ── Meta (bienvenida y Ajustes) ──
function campoMeta({ N, limite, unidad = 'pesos' }) {
  const radio = (v, t) => `<label><input type="radio" name="unidad" value="${v}" ${unidad === v ? 'checked' : ''}>${t}</label>`;
  return `
    <fieldset class="segmento" aria-label="Unidad de la meta">${radio('pesos', 'En pesos ($)')}${radio('monedas', 'En monedas')}</fieldset>
    <label>Monto de tu meta
      <input class="monto-grande" type="number" name="monto" inputmode="numeric" min="1" step="1" required value="${unidad === 'pesos' ? c.aPesos(N) : N}">
    </label>
    <p class="chico equivale" aria-live="polite"></p>
    <div class="chips">${[50000, 100000, 250000].map(p => `<button type="button" data-accion="chip" data-pesos="${p}">${pesos(p)}</button>`).join('')}</div>
    <label>Fecha límite (opcional)<input type="date" name="limite" value="${limite ?? ''}" min="${hoyISO()}"></label>`;
}
function leerMeta(root) {
  const unidad = root.querySelector('[name=unidad]:checked').value;
  const v = entero(root.querySelector('[name=monto]').value);
  const N = v > 0 ? (unidad === 'pesos' ? c.aMonedas(v) : v) : 0;
  return { N, limite: root.querySelector('[name=limite]').value || null, unidad };
}
function actualizarEquivale(root) {
  const { N, unidad } = leerMeta(root);
  root.querySelector('.equivale').textContent = !N ? 'Escribe un monto mayor que cero.'
    : unidad === 'pesos' ? `Equivale a ${mon(N)} de $500` : `Equivale a ${pesos(c.aPesos(N))}`;
}

// ── Pantallas ──
const pintar = {};

pintar.bienvenida = () => {
  if (paso === 1) return `
    <p class="pasos">Paso 1 de 3</p>
    <h2>¿Cuánto quieres juntar?</h2>
    <p class="chico">Parte con una meta clara. Cada moneda de $500 suma más rápido de lo que parece.</p>
    ${campoMeta(borrador)}
    <button class="btn principal ancho" data-accion="paso" data-a="2">Seguir a elegir reto</button>`;
  if (paso === 2) {
    const r = { tipo: '', m: 4, n: 10, a1: 1, ...s.reto };
    const opcion = tipo => `<label class="opcion"><input type="radio" name="tipo" value="${tipo}" ${borrador.tipo === tipo ? 'checked' : ''}>
      <span class="marca-radio"></span><span><b>${NOMBRES[tipo]}</b><span class="chico">${resumenReto({ ...r, tipo }, borrador.N)}</span></span></label>`;
    return `
      <p class="pasos">Paso 2 de 3</p>
      <h2>Elige tu reto</h2>
      <p class="chico">Un ritmo semanal te ayuda a no olvidarte de tu alcancía. Lo puedes cambiar después.</p>
      <fieldset class="opciones" aria-label="Reto">${['parejo', 'escalera', 'plazo', 'libre'].map(opcion).join('')}</fieldset>
      <div class="campos"><button class="btn" data-accion="paso" data-a="1">Atrás</button><button class="btn principal" data-accion="paso" data-a="3">Confirmar reto</button></div>`;
  }
  return `
    <p class="pasos">Paso 3 de 3</p>
    <h2>¡Listo!</h2>
    <p>Tu alcancía parte con una meta de <b>${pesos(c.aPesos(borrador.N))} (${mon(borrador.N)})</b> y el reto <b>${NOMBRES[borrador.tipo]}</b>${borrador.limite ? `, con fecha límite el ${fecha(diaLocal(borrador.limite))}` : ''}.</p>
    <div class="estado neutro">${icono('i-candado')}<span>Todo queda guardado solo en tu teléfono, sin cuentas ni claves.</span></div>
    <button class="btn principal ancho" data-accion="empezar">Empezar</button>
    <button class="btn ancho" data-accion="paso" data-a="2">Cambiar reto</button>`;
};

pintar.inicio = () => {
  const N = s.meta.N, L = llevo();
  const pct = L >= N ? 100 : Math.min(99, Math.round(L / N * 100));
  const per = 2 * Math.PI * 40;
  const g = seguimiento();
  let estado;
  if (L >= N) estado = `<div class="estado bien">${icono('i-check')}<span>¡Llegaste a tu meta! Cuando quieras, rompe la alcancía en Ajustes.</span></div>`;
  else if (!g) estado = `<div class="estado neutro">${icono('i-reto')}<span>Ahorro libre: echa cuando puedas.</span></div>`;
  else {
    const [cls, ic, txt] = g.dif > 0 ? ['bien', 'i-sube', `Vas ${mon(g.dif)} adelante del reto`]
      : g.dif < 0 ? ['mal', 'i-baja', `Vas ${mon(-g.dif)} atrás del reto`]
      : ['bien', 'i-check', 'Vas al día con el reto'];
    estado = `<div class="estado ${cls}">${icono(ic)}<span>${txt}</span>
      <button class="btn-icono" data-accion="info" data-que="seguimiento" aria-label="¿Cómo se calcula si voy al día?">${icono('i-info')}</button></div>`;
  }
  const instalada = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const avisoInstalar = instalada || s.sinAvisoInstalar ? '' : `
    <div class="estado neutro">${icono('i-bajar')}
      <span>Instala la app para no perder tu ahorro. <button class="enlace" data-accion="ver-instalar">Ver cómo</button></span>
      <button class="btn-icono" data-accion="cerrar-aviso-instalar" aria-label="Cerrar aviso">${icono('i-cerrar')}</button></div>`;
  return `
    <article class="tarjeta"><div class="fila">
      <div class="crece">
        <p class="chico">Total ahorrado</p>
        <p class="grande">${pesos(c.aPesos(L))}</p>
        <p><b>${mon(L)}</b></p>
        <p class="chico">Meta: ${pesos(c.aPesos(N))} · ${mon(N)}${s.meta.limite ? ` · hasta el ${fecha(diaLocal(s.meta.limite))}` : ''}</p>
      </div>
      <div class="anillo" role="img" aria-label="Avance: ${pct} por ciento de la meta">
        <svg viewBox="0 0 100 100"><circle class="fondo-anillo" cx="50" cy="50" r="40"/>
          <circle class="avance" cx="50" cy="50" r="40" stroke-dasharray="${per}" stroke-dashoffset="${per * (1 - pct / 100)}"/></svg>
        <span aria-hidden="true">${pct} %</span>
      </div>
    </div></article>
    ${estado}
    <section class="tarjeta monedas" aria-label="Registrar monedas">
      <div class="botones-moneda">
        <button class="mas-uno" data-accion="mas1">+1<small>moneda</small></button>
        <button class="btn mas-n" data-accion="varias">+n<small>Varias</small></button>
      </div>
      <p class="chico">Cada toque suma $500 a tu alcancía</p>
    </section>
    ${avisoInstalar}
    <article class="tarjeta">
      <div class="entre"><h3>Últimos depósitos</h3>${s.depositos.length ? '<a class="enlace" href="#depositos">Ver todos</a>' : ''}</div>
      ${s.depositos.length ? listaDepositos(s.depositos.slice(-3).reverse()) : '<p class="chico">Aún no echas monedas. Toca +1 cuando eches la primera.</p>'}
    </article>`;
};

pintar.depositos = () => `
  <a class="enlace" href="#inicio">← Volver a Inicio</a>
  <article class="tarjeta">
    ${s.depositos.length
      ? `<p class="chico">Toca un depósito para corregirlo o borrarlo.</p>${listaDepositos([...s.depositos].reverse())}`
      : '<p class="chico">Todavía no hay depósitos.</p>'}
  </article>`;

pintar.reto = () => {
  const N = s.meta.N, act = s.reto.tipo;
  const campo = (clave, texto, min, max = '') => `<label>${texto}<input type="number" inputmode="numeric" data-reto="${clave}" min="${min}" ${max && `max="${max}"`} step="1" value="${s.reto[clave]}"></label>`;
  const campos = {
    parejo: `<div class="campos">${campo('m', 'Monedas por semana', 1, 1000)}</div>`,
    plazo: `<div class="campos">${campo('n', 'Semanas', 2, 104)}${campo('a1', 'Parto con', 1, 1000)}</div>`,
  };
  const tarjeta = tipo => `
    <article class="tarjeta reto ${act === tipo ? 'activo' : ''}" data-tipo="${tipo}">
      <div class="entre"><h3>${NOMBRES[tipo]}</h3>
        ${act === tipo ? `<span class="sello">${icono('i-check')}Activo</span>` : `<button class="btn" data-accion="elegir-reto" data-tipo="${tipo}">Elegir</button>`}</div>
      <p class="chico resumen">${resumenReto({ ...s.reto, tipo }, N)}</p>
      ${campos[tipo] ?? ''}
    </article>`;
  const g = seguimiento();
  let calendario = '';
  if (g) {
    let cumplidas = 0;
    const semanas = g.a.slice(0, g.n).map((ak, i) => {
      const dk = g.d[i];
      let cls = '', ic = '', txt = '';
      if (i < g.k) {
        if (dk >= ak) { cls = 'cumplida'; ic = 'i-check'; txt = 'cumplida'; cumplidas++; }
        else { cls = 'debe'; ic = 'i-baja'; txt = `faltaron ${ak - dk}`; }
      } else if (i === g.k) { cls = 'actual'; ic = 'i-reloj'; txt = 'esta semana'; }
      return `<li class="${cls}"><b>${ic ? icono(ic) : ''}S${i + 1}</b>reto ${ak}${i <= g.k ? ` · echaste ${dk}<br>${txt}` : ''}</li>`;
    }).join('');
    calendario = `
      <article class="tarjeta">
        <div class="entre"><h3>Calendario semanal</h3>
          <button class="btn-icono" data-accion="info" data-que="reto" aria-label="¿Cómo se calcula el reto?">${icono('i-info')}</button></div>
        <p class="chico">${NOMBRES[act]} · semana ${Math.min(g.k + 1, g.n)} de ${g.n} · ${cumplidas} cumplidas</p>
        <ul class="semanas">${semanas}</ul>
      </article>`;
  }
  return `<h2>Elige cómo juntar</h2>${['parejo', 'escalera', 'plazo', 'libre'].map(tarjeta).join('')}${calendario}`;
};

pintar.proyeccion = () => {
  const N = s.meta.N, L = llevo(), p = c.proyeccion(puntos(), N);
  const botonInfo = `<button class="btn" data-accion="info" data-que="proyeccion">${icono('i-info')}¿Cómo se calcula?</button>`;
  if (L >= N) return `<article class="tarjeta vacio">${icono('i-check')}<h3>¡Llegaste a tu meta!</h3><p class="chico">Juntaste ${mon(L)} (${pesos(c.aPesos(L))}).</p></article>`;
  if (p.estado === 'pocos' || p.estado === 'sin-ritmo') return `
    <article class="tarjeta vacio">${icono('i-proyeccion')}
      <h3>Registra depósitos en 3 días distintos para ver tu proyección</h3>
      <p class="chico">Con dos días te mostramos un ritmo preliminar; con tres, la fecha en que llegas a tu meta.</p>
      <a class="btn principal" href="#inicio">Ir a echar monedas</a>
    </article>`;
  if (p.estado === 'preliminar') return `
    <article class="tarjeta"><p class="chico">Ritmo preliminar</p>
      <p class="grande">${dec(p.ritmoSemanal)} monedas/semana</p>
      <p class="chico">Con dos días todavía no hay fecha firme. Registra en un día más para estimarla.</p>${botonInfo}
    </article>`;
  const hoy = c.diaDesde(s.inicio, new Date());
  const llega = p.diaMeta <= hoy ? 'muy pronto' : `el ${fecha(c.fechaDelDia(s.inicio, p.diaMeta))}`;
  let plazo = '';
  if (s.meta.limite) {
    const limite = diaLocal(s.meta.limite);
    plazo = c.fechaDelDia(s.inicio, p.diaMeta) <= limite
      ? `<div class="estado bien">${icono('i-check')}<span>Llegas antes de tu fecha límite (${fecha(limite)}).</span></div>`
      : `<div class="estado mal">${icono('i-baja')}<span>Con este ritmo no llegas al ${fecha(limite)}: necesitas ${mon(c.faltaPorSemana(N, L, c.diaDesde(new Date(), limite)))} por semana.</span></div>`;
  }
  return `
    <article class="tarjeta"><p class="chico">Estimación actual</p>
      <p class="grande">Llegas aprox. ${llega}</p>
      <p>Tu ritmo: <b>${dec(p.ritmoSemanal)} monedas/semana</b> · te faltan ${mon(N - L)}</p>${botonInfo}
    </article>
    ${plazo}`;
};

pintar.ajustes = () => {
  const L = llevo(), g = seguimiento();
  const tema = s.tema ?? 'auto';
  const radio = (v, t) => `<label><input type="radio" name="tema" value="${v}" ${tema === v ? 'checked' : ''}>${t}</label>`;
  const historial = s.historial?.length ? `
    <article class="tarjeta"><h3>Historial de alcancías</h3><ul class="lista">${s.historial.map(h => `
      <li><span class="item"><span><b>Cerrada el ${fecha(h.cerrada)}</b><span class="chico">${mon(h.monedas)} · meta ${mon(h.N)}</span></span>
      <span class="monto">${pesos(c.aPesos(h.monedas))}</span></span></li>`).join('')}</ul></article>` : '';
  return `
    <article class="tarjeta"><h3>Tu alcancía</h3><ul class="lista">
      <li><button class="item" data-accion="cambiar-meta"><span><b>Meta</b>
        <span class="chico">${pesos(c.aPesos(s.meta.N))} · ${mon(s.meta.N)}${s.meta.limite ? ` · hasta el ${fecha(diaLocal(s.meta.limite))}` : ''}</span></span>
        <span class="enlace">Cambiar</span></button></li>
      <li><a class="item" href="#reto"><span><b>Reto</b>
        <span class="chico">${NOMBRES[s.reto.tipo]}${g ? ` (semana ${Math.min(g.k + 1, g.n)} de ${g.n})` : ''}</span></span>
        <span class="enlace">Cambiar</span></a></li>
    </ul></article>
    <article class="tarjeta"><h3>Apariencia</h3>
      <fieldset class="segmento" aria-label="Tema">${radio('auto', 'Como el teléfono')}${radio('claro', 'Claro')}${radio('oscuro', 'Oscuro')}</fieldset></article>
    ${historial}
    <details class="tarjeta" id="instalar"><summary><b>Instalar la app</b></summary>
      <p class="chico">Instalada, tus datos quedan guardados: Safari puede borrar los de una página que no se instala y no se usa en 7 días.</p>
      <h3>iPhone</h3><ol><li>Abre esta página en Safari.</li><li>Toca el botón Compartir, abajo.</li><li>Elige “Agregar a inicio” y confirma.</li></ol>
      <h3>Android</h3><ol><li>Abre esta página en Chrome.</li><li>Toca el menú de tres puntos, arriba a la derecha.</li><li>Elige “Instalar app” o “Agregar a la pantalla principal”.</li></ol>
    </details>
    <div class="estado neutro">${icono('i-candado')}<span>Tus datos no salen de este teléfono: no hay cuentas ni servidor.</span></div>
    <button class="btn ancho" data-accion="romper">Romper la alcancía</button>
    <button class="btn peligro ancho" data-accion="borrar-todo">Borrar todos los datos</button>
    <p class="chico">Llevas ${mon(L)} en esta alcancía.</p>`;
};

// ── Explicaciones del botón ⓘ: la matemática con los números del usuario ──
const cuenta = lineas => `<div class="cuenta">${lineas.map(l => `<p${l.startsWith('=') ? ' class="formula"' : ''}>${l.replace(/^=/, '')}</p>`).join('')}</div>`;

function infoSeguimiento() {
  const g = seguimiento(), k = g.k;
  const d = g.d.slice(0, k + 1), a = g.a.slice(0, k + 1);
  return ['¿Cómo sé si voy al día?', `
    <p>Cada semana el reto pide aₖ monedas y tú echas dₖ. Se suman las dos hasta esta semana (la ${k + 1}) y se restan.</p>
    ${cuenta([
      `Tú: D = ${sumaTexto(d)} = ${g.D[k]}`,
      `Reto: A = ${sumaTexto(a)} = ${g.A[k]}`,
      `=D − A = ${g.D[k]} − ${g.A[k]} = ${dec(g.dif, 0)}`,
      `Esta semana: d${k + 1} − a${k + 1} = ${d[k]} − ${a[k]} = ${dec(d[k] - a[k], 0)}`,
    ])}
    <p class="chico">Si D − A es positivo vas adelante; si es negativo, atrás.</p>`];
}

function infoReto() {
  const r = s.reto, N = s.meta.N, a = retoDe(r, N), n = a.length, total = c.suma(a);
  let lineas;
  if (r.tipo === 'parejo') lineas = [`Meta N = ${N} monedas, ${r.m} por semana`, `=t = N ÷ m = ${N} ÷ ${r.m} ≈ ${dec(N / r.m, 2)} → ${n} semanas`];
  else if (r.tipo === 'escalera') lineas = [
    `1 + 2 + … + n = n(n + 1) / 2 ≥ ${N}`,
    `n² + n − ${2 * N} = 0`,
    `=n = (−1 + √(1 + 8·${N})) / 2 ≈ ${dec((-1 + Math.sqrt(1 + 8 * N)) / 2, 2)} → ${n} semanas`,
    `Total: ${n}·${n + 1} / 2 = ${total} monedas`];
  else {
    const d = c.aumentoConPlazo(N, r.n, r.a1);
    lineas = [
      `Sₙ = n/2 · (2a₁ + (n − 1)·d) = N`,
      `=d = (2N/n − 2a₁) / (n − 1) = (2·${N}/${r.n} − 2·${r.a1}) / ${r.n - 1} ≈ ${dec(d, 2)}`,
      `Monedas enteras: d′ = ⌈d⌉ = ${(a[1] ?? a[0]) - a[0]} → ${sumaTexto(a)}`,
      `Total: ${total} monedas`];
  }
  return [`Reto ${NOMBRES[r.tipo]}`, `${cuenta(lineas)}<p class="chico">El reto se redondea hacia arriba para llegar o pasar la meta con monedas enteras.</p>`];
}

function infoProyeccion() {
  const pts = puntos(), N = s.meta.N, p = c.proyeccion(pts, N);
  const lista = pts.length <= 6 ? pts.map(([x, y]) => `(${x}, ${y})`).join(', ')
    : `${pts.slice(0, 3).map(([x, y]) => `(${x}, ${y})`).join(', ')}, …, (${pts.at(-1).join(', ')})`;
  const lineas = [
    `Puntos: ${lista}`,
    `n = ${p.n} · Σx = ${miles(p.sx)} · Σy = ${miles(p.sy)} · Σxy = ${miles(p.sxy)} · Σx² = ${miles(p.sxx)}`,
    `=m = (n·Σxy − Σx·Σy) / (n·Σx² − (Σx)²) ≈ ${dec(p.m, 3)} monedas por día`,
    `Ritmo: 7·m ≈ ${dec(p.ritmoSemanal)} monedas por semana`,
    `=b = (Σy − m·Σx) / n ≈ ${dec(p.b, 2)}`,
  ];
  if (p.estado === 'estimada') lineas.push(
    `=Meta: m·x + b = ${N} → x = (${N} − (${dec(p.b, 2)})) / ${dec(p.m, 3)} ≈ ${dec(p.xMeta)}`,
    `Día ${p.diaMeta} desde que partiste → ${fecha(c.fechaDelDia(s.inicio, p.diaMeta))}`);
  return ['¿Cómo se calcula?', `
    <p>Cada punto es un día en que echaste monedas: x = días desde que partiste tu alcancía, y = monedas acumuladas.
    La recta que mejor pasa por esos puntos (mínimos cuadrados) da tu ritmo.</p>
    ${cuenta(lineas)}
    ${p.estado === 'preliminar' ? '<p class="chico">Con dos días la recta pasa justo por los dos puntos: por eso el ritmo es preliminar.</p>' : ''}`];
}

// ── Acciones (un solo listener para todos los botones con data-accion) ──
const acciones = {
  mas1: () => agregar(1),
  varias: () => hoja(`<form method="dialog">
      <div class="entre"><h2>Agregar varias monedas</h2>${CERRAR}</div>
      <div class="chips">${[2, 5, 10].map(n => `<button value="${n}">+${n} (${pesos(c.aPesos(n))})</button>`).join('')}</div>
      <label>¿Cuántas monedas?<input type="number" name="n" min="1" max="1000" step="1" inputmode="numeric" value="3" required></label>
      ${campoFecha(hoyISO())}
      <button class="btn principal ancho" value="ok">Agregar</button>
    </form>`, (v, f) => {
    const n = v === 'ok' ? entero(f.get('n')) : Number(v); // los chips devuelven su número
    if (n >= 1) agregar(n, fechaDeInput(f.get('fecha')));
  }),
  editar: b => {
    const dep = s.depositos.find(d => d.id === b.dataset.id);
    hoja(`<form method="dialog">
        <div class="entre"><h2>Corregir depósito</h2>${CERRAR}</div>
        <label>Monedas<input type="number" name="n" min="1" max="1000" step="1" inputmode="numeric" value="${dep.n}" required></label>
        ${campoFecha(isoDia(dep.fecha))}
        <button class="btn principal ancho" value="ok">Guardar</button>
        <button class="btn peligro ancho" value="borrar" formnovalidate>Borrar depósito</button>
      </form>`, (v, f) => {
      if (v === 'ok') {
        dep.n = entero(f.get('n'));
        if (f.get('fecha') !== isoDia(dep.fecha)) dep.fecha = fechaDeInput(f.get('fecha'));
      } else if (v === 'borrar') {
        s.depositos = s.depositos.filter(d => d !== dep);
        avisar('Depósito borrado', () => { s.depositos.push(dep); ordenar(); guardar(); mostrar(); });
      } else return;
      ordenar(); guardar(); mostrar();
    });
  },
  info: b => info(...{ seguimiento: infoSeguimiento, reto: infoReto, proyeccion: infoProyeccion }[b.dataset.que]()),
  chip: b => {
    const root = b.closest('form, section');
    root.querySelector('[name=unidad][value=pesos]').checked = true;
    root.querySelector('[name=monto]').value = b.dataset.pesos;
    actualizarEquivale(root);
  },
  paso: b => {
    const sec = $('#bienvenida');
    if (paso === 1) {
      const meta = leerMeta(sec);
      if (!meta.N) return sec.querySelector('[name=monto]').focus();
      Object.assign(borrador, meta);
    }
    if (paso === 2) borrador.tipo = sec.querySelector('[name=tipo]:checked').value;
    paso = Number(b.dataset.a);
    mostrar();
  },
  empezar: () => {
    s = {
      ...s,
      meta: { N: borrador.N, limite: borrador.limite },
      reto: { m: 4, n: 10, a1: 1, ...s.reto, tipo: borrador.tipo },
      inicio: new Date().toISOString(),
      depositos: [],
      historial: s.historial ?? [],
    };
    guardar(); paso = 1;
    location.hash = '#inicio';
    mostrar();
  },
  'elegir-reto': b => { s.reto.tipo = b.dataset.tipo; guardar(); mostrar(); },
  'cambiar-meta': () => {
    hoja(`<form method="dialog"><div class="entre"><h2>Tu meta</h2>${CERRAR}</div>
      ${campoMeta(s.meta)}<button class="btn principal ancho" value="ok">Guardar</button></form>`, (v, f) => {
      if (v !== 'ok') return;
      const meta = leerMeta(dlg);
      if (meta.N) { s.meta = { N: meta.N, limite: meta.limite }; guardar(); mostrar(); }
    });
    actualizarEquivale(dlg);
  },
  'ver-instalar': () => {
    history.pushState(null, '', '#ajustes'); // pushState no dispara hashchange, que repintaría y cerraría la sección
    mostrar();
    $('#instalar').open = true;
    $('#instalar').scrollIntoView();
  },
  'cerrar-aviso-instalar': () => { s.sinAvisoInstalar = true; guardar(); mostrar(); },
  romper: () => {
    const L = llevo();
    confirmar('¿Romper la alcancía?',
      `Guardaremos tus <b>${pesos(c.aPesos(L))} (${mon(L)})</b> en el historial y empiezas una alcancía nueva desde cero.`,
      'Sí, romper', () => {
        s.historial = [...(s.historial ?? []), { cerrada: new Date().toISOString(), monedas: L, N: s.meta.N }];
        borrador = { N: s.meta.N, limite: null, tipo: s.reto.tipo, unidad: 'pesos' };
        delete s.meta;
        s.depositos = [];
        guardar(); paso = 1; mostrar();
      });
  },
  'borrar-todo': () => {
    const L = llevo();
    confirmar('¿Borrar todos los datos?',
      `Se eliminan tu alcancía (<b>${mon(L)}, ${pesos(c.aPesos(L))}</b>), los depósitos y el historial. Esto no se puede deshacer.`,
      'Sí, borrar', () => {
        localStorage.removeItem(CLAVE);
        s = {}; paso = 1;
        aplicarTema(); mostrar();
      });
  },
};

document.addEventListener('click', e => {
  const b = e.target.closest('[data-accion]');
  if (b) acciones[b.dataset.accion](b);
});
document.addEventListener('input', e => {
  const t = e.target, root = t.closest('form, section');
  if (t.name === 'unidad') { // al cambiar de unidad se convierte el monto escrito
    const m = root.querySelector('[name=monto]'), v = entero(m.value) || 0;
    m.value = t.value === 'monedas' ? c.aMonedas(v) : c.aPesos(v);
  }
  if (t.name === 'unidad' || t.name === 'monto') actualizarEquivale(root);
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.reto) {
    const v = entero(t.value);
    if (v >= Number(t.min) && v <= Number(t.max)) { s.reto[t.dataset.reto] = v; guardar(); }
    const tarjeta = t.closest('.reto');
    // Si la tarjeta no es el reto activo solo cambia su resumen: repintar todo se comería el clic en «Elegir».
    if (tarjeta.classList.contains('activo')) mostrar();
    else tarjeta.querySelector('.resumen').textContent = resumenReto({ ...s.reto, tipo: tarjeta.dataset.tipo }, s.meta.N);
  }
  if (t.name === 'tema') { s.tema = t.value; aplicarTema(); guardar(); }
});
addEventListener('hashchange', mostrar);

aplicarTema();
mostrar();
