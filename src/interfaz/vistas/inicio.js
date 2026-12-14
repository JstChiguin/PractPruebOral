import { crear } from '../dom.js';
import { enlaceBoton, estadoVacio } from '../componentes.js';
import { icono } from '../icono.js';
import { resumir, formatearDuracion } from '../../dominio/estadisticas.js';

const cifra = (valor, rotulo) => crear('div', { clase: 'tarjeta' }, crear('p', { clase: 'cifra', texto: valor }), crear('p', { clase: 'suave', texto: rotulo }));

export async function vistaInicio(vista, parametro, { repositorio }) {
  const [evaluaciones, progreso, sesiones] = await Promise.all([repositorio.listarEvaluaciones(), repositorio.listarProgreso(), repositorio.listarSesiones()]);
  const resumen = resumir(evaluaciones, progreso, sesiones);
  vista.append(
    icono(),
    crear('h1', { texto: 'Prepara tu próxima evaluación' }),
    crear('p', { texto: 'Escribe tus preguntas, escúchalas, practica, ponte a prueba y revisa tu avance. Sirve para cualquier asignatura o idioma.' }),
    crear('p', { clase: 'nota', texto: 'Todo se guarda solo en este navegador. Si borras sus datos se perderán: exporta un respaldo de vez en cuando.' }));
  if (!evaluaciones.length) {
    vista.append(estadoVacio('Empieza creando tu primera evaluación o explorando un ejemplo ficticio.', enlaceBoton('Comenzar', '#/evaluaciones', 'boton boton-primario')));
    return;
  }
  vista.append(
    crear('div', { clase: 'rejilla' },
      cifra(String(resumen.evaluaciones), 'Evaluaciones'),
      cifra(`${resumen.practicadas} / ${resumen.preguntas}`, 'Preguntas practicadas'),
      cifra(`${resumen.dominio} %`, 'Dominio'),
      cifra(formatearDuracion(resumen.segundos), 'Tiempo de estudio')),
    crear('div', { clase: 'fila' },
      enlaceBoton('Seguir estudiando', '#/estudio', 'boton boton-primario'),
      enlaceBoton('Hacer un examen', '#/examen'),
      enlaceBoton('Mis evaluaciones', '#/evaluaciones')));
}
