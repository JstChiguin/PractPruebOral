import { crear } from './dom.js';

export function iniciarEnrutador({ rutas, contenedor, contexto, inicial = 'inicio' }) {
  let turno = 0;
  let limpiar = null;

  async function salir() {
    const pendiente = limpiar;
    limpiar = null;
    await pendiente?.();
  }

  async function mostrar(enfocar) {
    const [, pedida, parametro] = window.location.hash.split('/');
    const nombre = Object.hasOwn(rutas, pedida ?? '') ? pedida : inicial;
    turno += 1;
    const propio = turno;
    delete contenedor.dataset.lista;
    for (const dialogo of document.querySelectorAll('dialog[open]')) dialogo.close('');
    try {
      await salir();
      if (propio !== turno) return;
      const vista = crear('div', { 'data-vista': nombre });
      contenedor.replaceChildren(vista);
      const limpieza = await rutas[nombre](vista, parametro ?? '', contexto);
      if (propio !== turno) {
        await limpieza?.();
        return;
      }
      limpiar = limpieza ?? null;
      for (const enlace of document.querySelectorAll('[data-ruta]')) {
        if (enlace.dataset.ruta === nombre) enlace.setAttribute('aria-current', 'page');
        else enlace.removeAttribute('aria-current');
      }
      const titulo = vista.querySelector('h1');
      if (titulo && enfocar) {
        titulo.setAttribute('tabindex', '-1');
        titulo.focus();
      }
      contenedor.dataset.lista = nombre;
    } catch (error) {
      console.error('No se pudo mostrar la sección', error.name, error.message);
      contenedor.replaceChildren(crear('div', { clase: 'nota alerta', role: 'alert', texto: 'No se pudo mostrar esta sección. Recarga la página e inténtalo de nuevo.' }));
    }
  }

  window.addEventListener('hashchange', () => {
    if (window.location.hash !== '#contenido') mostrar(true);
  });
  window.addEventListener('pagehide', salir);
  window.addEventListener('pageshow', evento => {
    if (evento.persisted) mostrar(false);
  });
  mostrar(false);
  return { recargar: () => mostrar(false) };
}
