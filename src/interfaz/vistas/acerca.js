import { crear } from '../dom.js';
import { icono } from '../icono.js';
import { configuracion } from '../../configuracion.js';

const privacidad = [
  'No hay cuentas, analítica, publicidad ni rastreadores.',
  'Tus evaluaciones, progreso y grabaciones se guardan solo en este navegador.',
  'Si borras los datos del navegador puedes perderlos. Exporta respaldos de tus evaluaciones.',
  'El micrófono solo se usa cuando pulsas grabar y las grabaciones no se envían a ningún servidor.',
  'Algunas voces del navegador envían el texto a servicios externos. Vienen desactivadas.',
  'El almacenamiento local no está cifrado: cualquier persona con acceso a este perfil del navegador puede verlo.'
];

export function vistaAcerca(vista) {
  vista.append(
    icono(),
    crear('h1', { texto: 'Acerca de' }),
    crear('p', { texto: `${configuracion.nombre} ayuda a preparar evaluaciones orales y escritas de cualquier asignatura o idioma con tus propias preguntas.` }),
    crear('p', { clase: 'suave', texto: `Versión ${configuracion.version}. Autoría: Chiguin.` }),
    crear('h2', { texto: 'Privacidad' }),
    crear('ul', {}, privacidad.map(texto => crear('li', { texto }))),
    crear('h2', { texto: 'Enlaces' }),
    crear('div', { clase: 'fila' },
      crear('a', { href: configuracion.portafolio, target: '_blank', rel: 'noopener noreferrer', clase: 'boton', texto: 'Portafolio' }),
      crear('a', { href: configuracion.repositorio, target: '_blank', rel: 'noopener noreferrer', clase: 'boton', texto: 'Código fuente' })));
}
