# Moneda a Moneda

Aplicación web progresiva para ahorrar en monedas de $500: anotas cada moneda que echas a la alcancía, sigues un reto semanal y ves cuándo llegas a tu meta. Se usa en https://moneda.obsedium.cl.

Está hecha con HTML, CSS y JavaScript, sin librerías. Los datos se guardan en el teléfono (`localStorage`): no hay cuentas ni servidor.

| Archivo | Qué hace |
|---|---|
| `public/calculos.js` | toda la matemática: función lineal, sucesiones, cuadrática, mínimos cuadrados, vectores y cilindro |
| `public/app.js` | estado, pestañas, gráficos, botones y recorrido de la primera visita |
| `public/copia.js` | revisa una copia de respaldo antes de usarla |
| `public/vista.js` | letra y accesibilidad: tamaño, tema, contraste y movimiento |
| `public/index.html`, `public/estilos.css` | la página y su aspecto |
| `public/sw.js`, `public/manifest.webmanifest` | instalación y uso sin conexión |
| `pruebas.mjs` | casos con resultado conocido |

## Probarla

```
python3 -m http.server -d public 8000   # abrir http://localhost:8000/?ejemplo
node pruebas.mjs                        # sin salida = todo bien
```

`?ejemplo` carga 8 semanas de depósitos de muestra. Si hay datos propios, pregunta antes de reemplazarlos.

Cada push a `main` la publica en Cloudflare (`wrangler.toml`).
