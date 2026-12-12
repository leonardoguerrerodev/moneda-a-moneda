// node pruebas.mjs: casos de la §5 del plan de desarrollo v2. Sin salida = todo en verde.
import assert from 'node:assert/strict';
import * as c from './public/calculos.js';

const cerca = (x, y, tol = 1e-3) => assert.ok(Math.abs(x - y) < tol, `${x} ≉ ${y}`);

// Reto parejo / función lineal: 4 por semana, meta $100.000 → 50 semanas
assert.equal(c.aMonedas(100000), 200);
assert.equal(c.retoParejo(200, 4).length, 50);

// Reto con plazo: 200 monedas, 10 semanas, parte con 2 → d = 4, última semana 38
cerca(c.aumentoConPlazo(200, 10, 2), 4);
const plazo = c.retoConPlazo(200, 10, 2);
assert.equal(plazo.at(-1), 38);
assert.equal(c.suma(plazo), 200);

// Reto escalera / cuadrática: 200 monedas → 20 semanas, 210 monedas, $105.000
const escalera = c.retoEscalera(200);
assert.equal(escalera.length, 20);
assert.equal(c.suma(escalera), 210);
assert.equal(c.aPesos(210), 105000);

// Mínimos cuadrados: (7, 4), (14, 7), (21, 13), meta 100 → m ≈ 0,643, b = −1, día 158
const p = c.proyeccion([[7, 4], [14, 7], [21, 13]], 100);
assert.equal(p.estado, 'estimada');
cerca(p.m, 0.643);
cerca(p.b, -1);
assert.equal(p.diaMeta, 158);

// Pocos datos: 2 días distintos → ritmo preliminar, sin fecha; 1 día → nada
const pre = c.proyeccion([[7, 4], [14, 7]], 100);
assert.equal(pre.estado, 'preliminar');
assert.equal(pre.diaMeta, undefined);
assert.equal(c.proyeccion([[7, 4]], 100).estado, 'pocos');

// Reto con monedas enteras: 200 monedas, 10 semanas, parte con 1 → d = 4,22 → 5; 1, 6, …, 46; total 235
cerca(c.aumentoConPlazo(200, 10, 1), 4.222);
const enteras = c.retoConPlazo(200, 10, 1);
assert.deepEqual([enteras[0], enteras[1], enteras.at(-1)], [1, 6, 46]);
assert.equal(c.suma(enteras), 235);

// Cumplimiento semanal: d = (3, 4, 2), a = (1, 2, 3) → d − a = (2, 2, −1)
const d = [3, 4, 2], a = [1, 2, 3];
assert.deepEqual(c.resta(d, a), [2, 2, -1]);

// Adelantado o atrasado en el total: D = (3, 7, 9), A = (1, 3, 6), D − A = (2, 4, 3)
const D = c.acumulados(d), A = c.acumulados(a);
assert.deepEqual(D, [3, 7, 9]);
assert.deepEqual(A, [1, 3, 6]);
assert.deepEqual(c.resta(D, A), [2, 4, 3]);

// Fechas → vector d y puntos: dos depósitos el día 0 se juntan en un punto; el día 8 cae en la semana 2
const inicio = new Date(2026, 10, 1, 9).toISOString();
const deps = [
  { fecha: new Date(2026, 10, 1, 10).toISOString(), n: 2 },
  { fecha: new Date(2026, 10, 1, 20).toISOString(), n: 1 },
  { fecha: new Date(2026, 10, 9, 12).toISOString(), n: 3 },
];
assert.deepEqual(c.puntosDiarios(deps, inicio), [[0, 3], [8, 6]]);
assert.deepEqual(c.vectorSemanal(deps, inicio, 2), [3, 3]);
assert.equal(c.fechaDelDia(inicio, 8).getDate(), 9);

// Datos de ejemplo: en la semana 8 D − A = 38 − 36 = 2, con 13 puntos y fecha estimada
const E = c.EJEMPLO;
const ini = c.fechaDelDia(new Date(), -E.hoy);
const depE = E.dias.map(([x, n]) => ({ fecha: c.fechaDelDia(ini, x).toISOString(), n }));
const k = Math.floor(E.hoy / 7);
const DE = c.acumulados(c.vectorSemanal(depE, ini, k + 1)), AE = c.acumulados(c.retoEscalera(E.N));
assert.equal(DE[k] - AE[k], 2);
const ptsE = c.puntosDiarios(depE, ini);
assert.equal(ptsE.length, 13);
assert.equal(c.proyeccion(ptsE, E.N).diaMeta, 276);

// Cumplimiento semanal del ejemplo: d − a
assert.deepEqual(c.resta(c.vectorSemanal(depE, ini, k + 1), c.retoEscalera(E.N)), [1, 1, 0, 1, -1, 1, 1, -2]);

// Cilindro: moneda de 26 × 1,6 mm; 1.000 cm³ con f = 0,6 → 706 monedas; alcancía de 8 × 8 cm → 284, llena el día 390
cerca(c.V_MONEDA, 0.849);
cerca(c.volumenCilindro(10, 40 / Math.PI), 1000);
assert.equal(c.capacidad(10, 40 / Math.PI), 706);
const { diametro, alto, f } = c.ALCANCIA;
assert.equal(c.capacidad(diametro, alto, f), 284);
assert.equal(c.proyeccion(ptsE, 284).diaMeta, 390);

// Estado del reto escalera (1, 3, 6): adelante, al día, falta solo lo de esta semana, atrás
assert.equal(c.estadoReto([0, 4], [1, 3], 1), 'adelante');
assert.equal(c.estadoReto([1, 3], [1, 3], 1), 'al-dia');
assert.equal(c.estadoReto([1, 1], [1, 3], 1), 'semana');
assert.equal(c.estadoReto([0], [1], 0), 'semana'); // recién configurada: nadie parte atrasado
assert.equal(c.estadoReto([0, 0], [1, 3], 1), 'atras');

// Reto cambiado en la semana 8 del ejemplo: 38 monedas de base, faltan 162 y lo nuevo cuenta desde ese momento
const nuevo = { fecha: new Date(Date.now() + 1000).toISOString(), n: 5 };
const corte = c.separarDepositos([...depE, nuevo], new Date().toISOString());
assert.equal(corte.base, 38);
assert.deepEqual(corte.delReto, [nuevo]);
assert.ok(c.suma(c.reto({ tipo: 'plazo', n: 10, a1: 1 }, E.N - corte.base)) >= 162);
assert.equal(c.separarDepositos(depE, ini.toISOString()).base, 0); // sin cambio de reto no hay base

// Depósito anotado con fecha anterior: queda en su día aunque se agregue al final
assert.deepEqual(c.puntosDiarios([...deps, { fecha: new Date(2026, 10, 3, 23, 59).toISOString(), n: 4 }], inicio), [[0, 3], [2, 7], [8, 10]]);

// Distancias a la recta de (7, 4), (14, 7), (21, 13): recta en 3,5; 8 y 12,5 → d = (0,5; −1; 0,5); R² = 1 − 1,5 / 42
const recta = [[7, 4], [14, 7], [21, 13]], dis = c.dispersion(recta, c.minimosCuadrados(recta));
[0.5, -1, 0.5].forEach((x, i) => cerca(dis.d[i], x));
cerca(dis.max, 1);
cerca(dis.r2, 1 - 1.5 / 42);

// Qué tan firme es la fecha: pocos puntos, pocos días, pareja, con todo en un solo depósito, y el ejemplo
const firme = pts => c.fiabilidad(pts, c.dispersion(pts, c.minimosCuadrados(pts)).r2);
assert.equal(firme(recta), 'pocos');
assert.equal(firme([[0, 2], [1, 3], [2, 5]]), 'pocos'); // tres días seguidos
assert.equal(firme([[0, 1], [2, 2], [4, 3], [6, 4]]), 'pocos'); // 4 puntos en 6 días
assert.equal(firme([[0, 1], [2, 2], [4, 3], [7, 4]]), 'estable'); // 4 puntos en 7 días
assert.equal(firme([[0, 1], [7, 2], [14, 3], [21, 4], [28, 5], [35, 35]]), 'irregular');
assert.equal(firme(ptsE), 'estable');
// Quien cumple exacto un reto nunca sale irregular, aunque su acumulado suba en curva
for (const r of [c.retoParejo(200, 4), c.retoEscalera(20000), c.retoConPlazo(20000, 104, 1), c.retoConPlazo(200, 10, 2)]) {
  assert.equal(firme(c.acumulados(r).map((y, i) => [7 * i, y])), 'estable');
}

// Alcancía por volumen: 1.000 cm³ con f = 0,6 → 706 monedas; sin volumen vale el cilindro
assert.equal(c.volumenAlcancia({ diametro: 8, alto: 8, volumen: 1000 }), 1000);
assert.equal(c.monedasEnVolumen(1000, 0.6), 706);
assert.equal(c.monedasEnVolumen(c.volumenAlcancia(c.ALCANCIA), 0.6), 284);

// Ejemplo del seguimiento de la Etapa 2: a = (2, 6, 10), d = (3, 5, 12)
assert.deepEqual(c.resta([3, 5, 12], [2, 6, 10]), [1, -1, 2]);
assert.deepEqual(c.resta(c.acumulados([3, 5, 12]), c.acumulados([2, 6, 10])), [1, 0, 2]);

// Copia de respaldo: vuelve igual, y un archivo ajeno o alterado no entra
const { leerCopia } = await import('./public/copia.js');
const dia0 = '2026-12-01T12:00:00.000Z', estado = { N: 200, reto: { tipo: 'escalera', m: 4, n: 10, a1: 1, desde: dia0 }, alcancia: c.ALCANCIA, inicio: dia0, depositos: [{ fecha: dia0, n: 3 }], sacadas: 2, anteriores: [{ monedas: 200, hasta: dia0 }] };
const copia = datos => JSON.stringify({ app: 'moneda-a-moneda', datos });
assert.deepEqual(leerCopia(copia(estado)), estado);
for (const malo of ['hola', '{}', 'null', copia(null), copia({ ...estado, N: '<b>' }), copia({ ...estado, N: 0 }), copia({ ...estado, reto: { tipo: 'x' } }),
  copia({ ...estado, depositos: [{ fecha: 'ayer', n: 1 }] }), copia({ ...estado, depositos: [{ fecha: dia0, n: 1.5 }] }), JSON.stringify({ app: 'otra', datos: estado })]) assert.throws(() => leerCopia(malo), undefined, malo);
assert.equal(leerCopia(copia({ ...estado, extra: '<script>' })).extra, undefined);
assert.equal(leerCopia(copia({ ...estado, reto: { ...estado.reto, n: 0 } })).reto.n, 10); // campo que Escalera no usa
