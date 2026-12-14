import { configuracion } from '../configuracion.js';

function prepararMenuAyuda(verGuia) {
  const menu = document.getElementById('menu-ayuda');
  const disparador = document.getElementById('alternar-ayuda');
  const opciones = document.getElementById('opciones-ayuda');
  const mostrar = visible => {
    opciones.hidden = !visible;
    disparador.setAttribute('aria-expanded', String(visible));
  };
  disparador.addEventListener('click', () => mostrar(opciones.hidden));
  opciones.addEventListener('click', () => mostrar(false));
  menu.addEventListener('keydown', evento => {
    if (evento.key !== 'Escape' || opciones.hidden) return;
    evento.stopPropagation();
    mostrar(false);
    disparador.focus();
  });
  document.addEventListener('click', evento => {
    if (!menu.contains(evento.target)) mostrar(false);
  });
  document.getElementById('repetir-guia').addEventListener('click', verGuia);
}

export function prepararPie() {
  document.getElementById('version').textContent = `v${configuracion.version}`;
  document.getElementById('anio').textContent = String(new Date().getFullYear());
  const confirmacion = document.getElementById('correo-copiado');
  document.getElementById('copiar-correo').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(configuracion.correo);
      confirmacion.textContent = '✓ Correo copiado';
    } catch {
      confirmacion.textContent = 'No se pudo copiar. Selecciona el correo y cópialo manualmente.';
    }
    window.setTimeout(() => { confirmacion.textContent = ''; }, 3000);
  });
}

export function prepararMarco({ alternarTema, verGuia }) {
  prepararMenuAyuda(verGuia);
  prepararPie();
  document.getElementById('saltar').addEventListener('click', evento => {
    evento.preventDefault();
    document.getElementById('contenido').focus();
  });
  const menu = document.getElementById('alternar-menu');
  const navegacion = document.getElementById('navegacion');
  menu.addEventListener('click', () => {
    const abierta = navegacion.classList.toggle('abierta');
    menu.setAttribute('aria-expanded', String(abierta));
  });
  navegacion.addEventListener('click', () => {
    navegacion.classList.remove('abierta');
    menu.setAttribute('aria-expanded', 'false');
  });
  document.getElementById('alternar-tema').addEventListener('click', alternarTema);
}

export function aplicarTema(preferencia) {
  const claro = preferencia === 'claro' || (preferencia === 'auto' && window.matchMedia('(prefers-color-scheme: light)').matches);
  document.documentElement.dataset.tema = claro ? 'claro' : 'oscuro';
  document.querySelector('meta[name="theme-color"]').setAttribute('content', claro ? '#f4f7fa' : '#0f1923');
  return claro ? 'claro' : 'oscuro';
}
