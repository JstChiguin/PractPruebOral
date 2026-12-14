import { crear, boton } from '../dom.js';
import { icono } from '../icono.js';
import { pasos } from './pasos.js';

const margen = 12;
const reservaFirma = 72;

const acotar = (valor, minimo, maximo) => Math.min(Math.max(valor, minimo), Math.max(minimo, maximo));

function primerVisible(selectores) {
  for (const selector of selectores) {
    const elemento = document.querySelector(selector);
    if (elemento?.checkVisibility()) return elemento;
  }
  return null;
}

export function crearRecorrido({ contexto, contenedor }) {
  let actual = null;

  function colocar() {
    if (!actual) return;
    const { tarjeta, foco, objetivo } = actual;
    const ancho = tarjeta.offsetWidth;
    const alto = tarjeta.offsetHeight;
    const limite = window.innerHeight - reservaFirma;
    if (!objetivo?.isConnected) {
      foco.hidden = true;
      tarjeta.style.left = `${Math.max(margen, (document.documentElement.clientWidth - ancho) / 2)}px`;
      tarjeta.style.top = `${acotar((window.innerHeight - alto) / 2, margen, limite - alto)}px`;
      return;
    }
    const caja = objetivo.getBoundingClientRect();
    foco.hidden = false;
    foco.style.left = `${caja.left - 6}px`;
    foco.style.top = `${caja.top - 6}px`;
    foco.style.width = `${caja.width + 12}px`;
    foco.style.height = `${caja.height + 12}px`;
    let arriba = caja.bottom + margen;
    if (arriba + alto > limite) {
      arriba = caja.top - margen - alto;
      if (arriba < margen) arriba = caja.top > window.innerHeight / 2 ? margen : limite - alto;
    }
    tarjeta.style.top = `${acotar(arriba, margen, limite - alto)}px`;
    tarjeta.style.left = `${acotar(caja.left, margen, document.documentElement.clientWidth - ancho - margen)}px`;
  }

  function esperarVista(nombre) {
    return new Promise(resolver => {
      if (contenedor.dataset.lista === nombre) return resolver();
      const observador = new MutationObserver(() => {
        if (contenedor.dataset.lista === nombre) terminarEspera();
      });
      const limite = window.setTimeout(terminarEspera, 4000);
      function terminarEspera() {
        observador.disconnect();
        window.clearTimeout(limite);
        resolver();
      }
      observador.observe(contenedor, { attributes: true, attributeFilter: ['data-lista'] });
      return undefined;
    });
  }

  async function mostrarPaso(indice) {
    const recorrido = actual;
    recorrido.indice = indice;
    recorrido.turno += 1;
    const turno = recorrido.turno;
    const vigente = () => actual === recorrido && recorrido.turno === turno;
    const paso = pasos[indice];
    for (const control of recorrido.tarjeta.querySelectorAll('button')) control.disabled = true;
    const destino = paso.ruta ? await paso.ruta(contexto) : null;
    if (!vigente()) return;
    if (destino && window.location.hash !== `#/${destino}`) {
      recorrido.rutaPropia = `#/${destino}`;
      delete contenedor.dataset.lista;
      window.location.hash = recorrido.rutaPropia;
      await esperarVista(destino.split('/')[0]);
      if (!vigente()) return;
    }
    recorrido.objetivo = primerVisible(paso.objetivos);
    recorrido.objetivo?.scrollIntoView({ block: 'center', inline: 'nearest' });

    const ultimo = indice === pasos.length - 1;
    const principal = boton(ultimo ? 'Finalizar' : 'Siguiente', () => (ultimo ? terminar() : mostrarPaso(indice + 1)), { clase: 'boton-primario' });
    recorrido.tarjeta.dataset.paso = paso.id;
    recorrido.tarjeta.replaceChildren(
      crear('p', { clase: 'etiqueta', texto: `Paso ${indice + 1} de ${pasos.length}` }),
      crear('progress', { max: pasos.length, value: indice + 1, 'aria-label': 'Progreso de la guía' }),
      paso.id === 'bienvenida' ? icono(56) : null,
      crear('h2', { id: 'guia-titulo', texto: paso.titulo }),
      crear('p', { id: 'guia-texto', 'aria-live': 'polite', texto: paso.texto }),
      crear('div', { clase: 'guia-acciones' },
        boton('Omitir', () => terminar()),
        boton('Anterior', () => mostrarPaso(indice - 1), { disabled: indice === 0 }),
        principal));
    colocar();
    principal.focus({ preventScroll: true });
  }

  async function terminar({ volver = true } = {}) {
    if (!actual) return;
    const { tarjeta, foco, origen, limpiar, focoPrevio } = actual;
    const teniaFoco = tarjeta.contains(document.activeElement);
    actual = null;
    limpiar();
    for (const control of tarjeta.querySelectorAll('button')) control.disabled = true;
    foco.remove();
    contexto.guiaActiva = false;
    if (volver && window.location.hash !== origen) window.location.hash = origen;
    else if (volver && teniaFoco) (focoPrevio?.checkVisibility() && focoPrevio !== document.body ? focoPrevio : contenedor).focus();
    await contexto.guardarAjustes({ guiaVista: true }).catch(() => {});
    tarjeta.remove();
  }

  function iniciar() {
    if (actual) terminar({ volver: false });
    const tarjeta = crear('div', { clase: 'guia-tarjeta', role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'guia-titulo', 'aria-describedby': 'guia-texto' });
    const foco = crear('div', { clase: 'guia-foco', 'aria-hidden': 'true', hidden: true });
    const recolocar = () => window.requestAnimationFrame(colocar);
    const alNavegar = () => {
      if (window.location.hash !== actual?.rutaPropia && window.location.hash !== '#contenido') terminar({ volver: false });
    };
    const alPulsar = evento => {
      if (evento.key === 'Escape' && !document.querySelector('dialog[open]')) terminar();
    };
    const observador = new MutationObserver(recolocar);
    actual = {
      tarjeta,
      foco,
      indice: 0,
      turno: 0,
      objetivo: null,
      focoPrevio: document.activeElement,
      origen: window.location.hash || '#/inicio',
      rutaPropia: window.location.hash,
      limpiar() {
        observador.disconnect();
        window.removeEventListener('resize', recolocar);
        window.removeEventListener('scroll', recolocar, true);
        window.removeEventListener('hashchange', alNavegar);
        document.removeEventListener('keydown', alPulsar);
      }
    };
    contexto.guiaActiva = true;
    document.body.append(foco, tarjeta);
    observador.observe(contenedor, { childList: true, subtree: true });
    window.addEventListener('resize', recolocar);
    window.addEventListener('scroll', recolocar, true);
    window.addEventListener('hashchange', alNavegar);
    document.addEventListener('keydown', alPulsar);
    return mostrarPaso(0);
  }

  return { iniciar, alCargar: nombre => esperarVista(nombre).then(iniciar) };
}
