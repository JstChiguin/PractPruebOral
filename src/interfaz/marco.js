import { configuracion } from '../configuracion.js';

export function prepararMarco({ alternarTema }) {
  document.getElementById('version').textContent = `v${configuracion.version}`;
  document.getElementById('anio').textContent = String(new Date().getFullYear());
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

export function aplicarTema(preferencia) {
  const claro = preferencia === 'claro' || (preferencia === 'auto' && window.matchMedia('(prefers-color-scheme: light)').matches);
  document.documentElement.dataset.tema = claro ? 'claro' : 'oscuro';
  document.querySelector('meta[name="theme-color"]').setAttribute('content', claro ? '#f4f7fa' : '#0f1923');
  return claro ? 'claro' : 'oscuro';
}
