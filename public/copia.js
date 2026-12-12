// copia.js: revisa una copia de respaldo antes de usarla. El archivo viene de fuera: solo pasan los campos conocidos y con valores posibles.
const numero = (x, min, max) => { if (typeof x !== 'number' || !(x >= min && x <= max)) throw new Error('número fuera de rango'); return x; };
const entero = (x, min, max) => { if (!Number.isInteger(x)) throw new Error('no es entero'); return numero(x, min, max); };
const dia = x => { const d = new Date(x); if (typeof x !== 'string' || isNaN(d)) throw new Error('fecha inválida'); return d.toISOString(); };
// Un campo que el reto elegido no usa puede haberse guardado con cualquier número: se cambia por el de siempre
const sino = (revisar, x, min, max, normal) => { try { return revisar(x, min, max); } catch { return normal; } };
const lista = x => { if (!Array.isArray(x) || x.length > 20000) throw new Error('no es una lista'); return x; };

// Devuelve el estado limpio, o lanza un error si el archivo no sirve.
export function leerCopia(texto) {
  const { app, datos: g } = JSON.parse(texto);
  if (app !== 'moneda-a-moneda') throw new Error('no es una copia de la app');
  if (!['parejo', 'escalera', 'plazo'].includes(g.reto.tipo)) throw new Error('reto desconocido');
  const a = g.alcancia;
  return {
    N: entero(g.N, 1, 20000),
    reto: { tipo: g.reto.tipo, m: sino(entero, g.reto.m, 1, 1000, 4), n: sino(entero, g.reto.n, 2, 104, 10), a1: sino(entero, g.reto.a1, 1, 1000, 1), desde: dia(g.reto.desde ?? g.inicio) },
    ...(a && { alcancia: { diametro: sino(numero, a.diametro, 1, 100, 8), alto: sino(numero, a.alto, 1, 100, 8), f: sino(numero, a.f, 0.1, 1, 0.6), ...(a.volumen && { volumen: numero(a.volumen, 10, 800000) }) } }),
    inicio: dia(g.inicio),
    depositos: lista(g.depositos).map(d => ({ fecha: dia(d.fecha), n: entero(d.n, 1, 1000) })).sort((p, q) => new Date(p.fecha) - new Date(q.fecha)),
    sacadas: entero(g.sacadas ?? 0, 0, 1e7),
    anteriores: lista(g.anteriores ?? []).map(x => ({ monedas: entero(x.monedas, 1, 1e7), hasta: dia(x.hasta) })),
    ...(g.ejemplo === true && { ejemplo: true }),
  };
}
