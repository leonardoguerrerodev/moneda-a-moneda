// calculos.js: solo matemática, sin pantalla. Lo usan app.js y pruebas.mjs.
// Notación de la Tabla 1 v3: N = monedas de la meta, d = depósitos por semana, a = reto por semana.

export const VALOR = 500;
export const aMonedas = pesos => Math.ceil(pesos / VALOR); // N = M / 500, hacia arriba para llegar a la meta
export const aPesos = monedas => monedas * VALOR;

// ── Vectores ──
export const suma = v => v.reduce((s, x) => s + x, 0);                // Σ
export const acumulados = v => { let s = 0; return v.map(x => (s += x)); }; // Dₖ = d₁ + … + dₖ
export const resta = (u, v) => u.map((x, i) => x - (v[i] ?? 0));       // u − v

// ── Retos: cada uno devuelve a = (a₁, …, aₙ), las monedas de cada semana ──

// Parejo: m monedas por semana durante t = N / m semanas (función lineal).
export function retoParejo(N, m) {
  return Array(Math.ceil(N / m)).fill(m);
}

// Escalera: 1, 2, 3, … hasta que n(n+1)/2 ≥ N → n² + n − 2N = 0 → n = ⌈(−1 + √(1 + 8N)) / 2⌉.
export function retoEscalera(N) {
  const n = Math.ceil((-1 + Math.sqrt(1 + 8 * N)) / 2);
  return Array.from({ length: n }, (_, k) => k + 1);
}

// Con plazo: n semanas partiendo con a₁; de Sₙ = n/2·(2a₁ + (n − 1)d) = N se despeja d.
export function aumentoConPlazo(N, n, a1) {
  return (2 * N / n - 2 * a1) / (n - 1);
}
export function retoConPlazo(N, n, a1) {
  if (n < 2) return [Math.max(N, a1)];
  // d′ = ⌈d⌉: monedas enteras, así el total llega o supera la meta. El 1e-9 evita que 4,0000000001 suba a 5.
  const d = Math.max(0, Math.ceil(aumentoConPlazo(N, n, a1) - 1e-9));
  return Array.from({ length: n }, (_, k) => a1 + k * d);
}

// El reto elegido para juntar N monedas.
export function reto({ tipo, m, n, a1 }, N) {
  return tipo === 'parejo' ? retoParejo(N, m) : tipo === 'plazo' ? retoConPlazo(N, n, a1) : retoEscalera(N);
}

// Un reto cambiado a mitad de camino parte en `desde`: lo echado antes es la base y se descuenta de la meta.
export function separarDepositos(depositos, desde) {
  const antes = depositos.filter(d => new Date(d.fecha) < new Date(desde));
  return { base: suma(antes.map(d => d.n)), delReto: depositos.filter(d => !antes.includes(d)) };
}

// D − A en la semana k, en palabras. Si es negativo solo por la semana en curso, todavía no es un atraso.
export function estadoReto(D, A, k) {
  if (D[k] > A[k]) return 'adelante';
  if (D[k] === A[k]) return 'al-dia';
  return D[k] >= (A[k - 1] ?? 0) ? 'semana' : 'atras';
}

// ── Cilindros (P4): cuántas monedas caben en la alcancía ──
// Moneda de $500: 26 mm de diámetro y 1,6 mm de espesor, medida con pie de metro. Todo en cm.
export const volumenCilindro = (diametro, alto) => Math.PI * (diametro / 2) ** 2 * alto; // V = π·r²·h
export const V_MONEDA = volumenCilindro(2.6, 0.16); // ≈ 0,849 cm³
export const ALCANCIA = { diametro: 8, alto: 8, f: 0.6 }; // f: factor de llenado (supuesto), por los huecos entre monedas
// Hacia abajo: una moneda que no cabe entera no cabe.
export const monedasEnVolumen = (V, f = ALCANCIA.f) => Math.floor(f * V / V_MONEDA);
export const capacidad = (diametro, alto, f = ALCANCIA.f) => monedasEnVolumen(volumenCilindro(diametro, alto), f);
// V de la alcancía en cm³: el que anotó la persona o, si no hay, el del cilindro.
export const volumenAlcancia = ({ diametro, alto, volumen }) => volumen ?? volumenCilindro(diametro, alto);

// ── Fechas → días y semanas desde que partió la alcancía ──
const medianoche = f => { const d = new Date(f); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
// Math.round y no floor: con el cambio de horario un día puede durar 23 o 25 horas.
export const diaDesde = (inicio, fecha) => Math.round((medianoche(fecha) - medianoche(inicio)) / 86400000);
export function fechaDelDia(inicio, dia) {
  const d = medianoche(inicio);
  d.setDate(d.getDate() + dia);
  return d;
}

// Vector d: monedas echadas en cada semana (semana 1 = días 0 a 6).
export function vectorSemanal(depositos, inicio, semanas) {
  const d = Array(semanas).fill(0);
  for (const dep of depositos) {
    const k = Math.floor(diaDesde(inicio, dep.fecha) / 7);
    if (k >= 0 && k < semanas) d[k] += dep.n;
  }
  return d;
}

// Puntos (día, monedas acumuladas): uno por cada día distinto con depósitos.
export function puntosDiarios(depositos, inicio) {
  const porDia = new Map();
  for (const dep of depositos) {
    const x = diaDesde(inicio, dep.fecha);
    porDia.set(x, (porDia.get(x) ?? 0) + dep.n);
  }
  let y = 0;
  return [...porDia].sort((p, q) => p[0] - q[0]).map(([x, n]) => [x, (y += n)]);
}

// ── Ajuste lineal por mínimos cuadrados: y = m·x + b ──
export function minimosCuadrados(puntos) {
  const n = puntos.length;
  let sx = 0, sy = 0, sxy = 0, sxx = 0;
  for (const [x, y] of puntos) { sx += x; sy += y; sxy += x * y; sxx += x * x; }
  const den = n * sxx - sx * sx;
  if (den === 0) return null; // todos los puntos el mismo día: no hay recta
  const m = (n * sxy - sx * sy) / den;
  return { n, sx, sy, sxy, sxx, m, b: (sy - m * sx) / n };
}

// Proyección (F6): con 2 días distintos solo un ritmo preliminar; desde 3, la fecha x = (N − b) / m.
export function proyeccion(puntos, N) {
  if (puntos.length < 2) return { estado: 'pocos' };
  const ajuste = minimosCuadrados(puntos);
  if (!ajuste || ajuste.m <= 0) return { estado: 'sin-ritmo' };
  const r = { ...ajuste, ritmoSemanal: ajuste.m * 7 };
  if (puntos.length === 2) return { estado: 'preliminar', ...r };
  return { estado: 'estimada', ...r, xMeta: (N - ajuste.b) / ajuste.m, diaMeta: Math.ceil((N - ajuste.b) / ajuste.m) };
}

// Distancias a la recta: dᵢ = yᵢ − (m·xᵢ + b), la mayor en valor absoluto y R² = 1 − Σdᵢ² / Σ(yᵢ − ȳ)².
export function dispersion(puntos, { m, b }) {
  const d = puntos.map(([x, y]) => y - (m * x + b));
  const media = suma(puntos.map(p => p[1])) / puntos.length;
  const total = suma(puntos.map(([, y]) => (y - media) ** 2));
  return { d, max: Math.max(...d.map(Math.abs)), r2: 1 - suma(d.map(x => x * x)) / total };
}

// Qué tan firme es la fecha. R_ESTABLE queda bajo el R² de un reto cumplido exacto, que también sube en curva (0,9375 o más).
export const R_ESTABLE = 0.9;
export function fiabilidad(puntos, r2) {
  if (puntos.length < 4 || puntos.at(-1)[0] - puntos[0][0] < 7) return 'pocos';
  return r2 >= R_ESTABLE ? 'estable' : 'irregular';
}

// Datos de ejemplo (demo y capturas): meta $100.000, reto escalera y 13 depósitos [día, monedas] en 8 semanas.
// d = (2, 3, 3, 5, 4, 7, 8, 6) → D₈ = 38 y A₈ = 36: “Vas 2 monedas adelante”.
export const EJEMPLO = {
  N: 200, tipo: 'escalera', hoy: 52,
  dias: [[1, 2], [8, 1], [11, 2], [15, 3], [22, 2], [25, 3], [29, 4], [36, 3], [39, 4], [43, 5], [46, 3], [50, 4], [52, 2]],
};
