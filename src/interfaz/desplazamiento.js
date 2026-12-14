import { crear, boton } from './dom.js';

const tolerancia = 8;

export function prepararDesplazamiento() {
  const principal = document.getElementById('contenido');
  const sinMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)');
  const desplazar = top => window.scrollTo({ top, behavior: sinMovimiento.matches ? 'instant' : 'smooth' });
  const arriba = boton('↑', () => desplazar(0), { clase: 'boton-desplazamiento', 'data-desplazar': 'arriba', 'aria-label': 'Volver al inicio de la página', title: 'Volver al inicio' });
  const abajo = boton('↓', () => desplazar(document.documentElement.scrollHeight), { clase: 'boton-desplazamiento', 'data-desplazar': 'abajo', 'aria-label': 'Ir al final de la página', title: 'Ir al final' });
  let pendiente = 0;

  function actualizar() {
    pendiente = 0;
    const restante = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
    const visibles = new Map([[arriba, window.scrollY > tolerancia], [abajo, restante > tolerancia]]);
    for (const [control, visible] of visibles) {
      const teniaFoco = document.activeElement === control;
      control.classList.toggle('fuera-de-uso', !visible);
      if (visible || !teniaFoco) continue;
      const otro = control === arriba ? abajo : arriba;
      if (visibles.get(otro)) otro.classList.remove('fuera-de-uso');
      (visibles.get(otro) ? otro : principal).focus({ preventScroll: true });
    }
  }

  function programar() {
    pendiente ||= window.requestAnimationFrame(actualizar);
  }

  document.body.append(crear('div', { clase: 'desplazamiento', role: 'group', 'aria-label': 'Desplazamiento de la página' }, arriba, abajo));
  window.addEventListener('scroll', programar, { passive: true });
  window.addEventListener('resize', programar);
  new ResizeObserver(programar).observe(document.body);
  actualizar();
}
