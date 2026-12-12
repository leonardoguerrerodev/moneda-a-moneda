// vista.js: letra y accesibilidad. Va en el <head>, antes de dibujar, para que la página no parpadee al abrir.
// Se guarda aparte de los depósitos: ni “Borrar todos los datos” ni “Deshacer” cambian cómo se ve.
(() => {
  const CLAVE = 'moneda-a-moneda-vista', raiz = document.documentElement;
  const oscuro = matchMedia('(prefers-color-scheme: dark)'), contraste = matchMedia('(prefers-contrast: more)');
  let v = {};
  try { v = JSON.parse(localStorage.getItem(CLAVE)) ?? {}; } catch { /* guardado ilegible: se parte de lo normal */ }
  v = { letra: 'normal', tema: 'auto', grandes: false, legible: false, quieto: false, ...v }; // sin `contraste` manda el teléfono

  function aplicar() {
    raiz.dataset.letra = v.letra;
    raiz.dataset.tema = v.tema === 'auto' ? (oscuro.matches ? 'oscuro' : 'claro') : v.tema;
    for (const k of ['grandes', 'legible', 'quieto']) raiz.toggleAttribute('data-' + k, v[k]);
    raiz.toggleAttribute('data-contraste', v.contraste ?? contraste.matches);
    document.querySelector('meta[name="theme-color"]').content = getComputedStyle(raiz).getPropertyValue('--fondo').trim();
    dispatchEvent(new Event('vista')); // app.js vuelve a dibujar los gráficos
  }
  aplicar();
  oscuro.addEventListener('change', aplicar);

  addEventListener('DOMContentLoaded', () => {
    const f = document.querySelector('#vista'), casillas = ['grandes', 'contraste', 'legible', 'quieto'];
    f.letra.value = v.letra; f.tema.value = v.tema;
    for (const k of casillas) f[k].checked = raiz.hasAttribute('data-' + k);
    contraste.addEventListener('change', () => { aplicar(); f.contraste.checked = raiz.hasAttribute('data-contraste'); });
    f.addEventListener('submit', e => e.preventDefault());
    f.addEventListener('change', e => {
      const { name, type, checked, value } = e.target;
      v[name] = type === 'checkbox' ? checked : value;
      localStorage.setItem(CLAVE, JSON.stringify(v));
      aplicar();
    });
  });
})();
