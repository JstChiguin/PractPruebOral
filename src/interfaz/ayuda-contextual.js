import { crear, boton } from './dom.js';

let contador = 0;

export function ayudaContextual(tema, texto) {
  contador += 1;
  const nota = crear('span', { clase: 'nota-ayuda', id: `nota-ayuda-${contador}`, role: 'note', hidden: true, texto });
  const mostrar = visible => {
    nota.hidden = !visible;
    disparador.setAttribute('aria-expanded', String(visible));
  };
  const disparador = boton('?', () => mostrar(nota.hidden), { clase: 'boton-ayuda', 'aria-label': `Qué es: ${tema}`, 'aria-expanded': 'false', 'aria-controls': nota.id });
  return crear('span', { clase: 'ayuda-contextual', al: {
    keydown: evento => {
      if (evento.key !== 'Escape' || nota.hidden) return;
      evento.stopPropagation();
      mostrar(false);
      disparador.focus();
    }
  } }, disparador, nota);
}
