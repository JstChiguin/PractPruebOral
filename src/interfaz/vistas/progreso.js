import { crear, boton } from '../dom.js';
import { campo, selector, estadoVacio, enlaceBoton, confirmar, avisar } from '../componentes.js';
import { ayudaContextual } from '../ayuda-contextual.js';
import { graficoBarras, tabla } from '../graficos.js';
import { resumir, detallarPreguntas, minutosPorDia, formatearDuracion } from '../../dominio/estadisticas.js';

const modos = { estudio: 'Estudio', examen: 'Examen', memorizacion: 'Memorización', simulacion: 'Simulación oral' };

const cifra = (valor, rotulo) => crear('div', { clase: 'tarjeta' }, crear('p', { clase: 'cifra', texto: valor }), crear('p', { clase: 'suave', texto: rotulo }));

function resultadosDe(sesion) {
  const contar = calificacion => sesion.resultados.filter(resultado => resultado.calificacion === calificacion).length;
  const calificadas = contar('correcta') + contar('parcial') + contar('incorrecta');
  return calificadas ? `${contar('correcta')} bien · ${contar('parcial')} parcial · ${contar('incorrecta')} mal` : `${sesion.resultados.length} practicadas`;
}

export async function vistaProgreso(vista, parametro, { repositorio }) {
  const zona = crear('div', {});
  let elegida = parametro;

  async function pintar() {
    const [todas, progreso, sesiones] = await Promise.all([repositorio.listarEvaluaciones(), repositorio.listarProgreso(), repositorio.listarSesiones()]);
    const evaluacion = todas.find(actual => actual.id === elegida);
    const evaluaciones = evaluacion ? [evaluacion] : todas;
    const propias = sesiones.filter(sesion => evaluaciones.some(actual => actual.id === sesion.evaluacionId));
    if (!todas.length) {
      zona.replaceChildren(estadoVacio('Crea una evaluación y practica para ver tu progreso.', enlaceBoton('Ir a Mis evaluaciones', '#/evaluaciones')));
      return;
    }
    const resumen = resumir(evaluaciones, progreso, propias);
    const detalle = detallarPreguntas(evaluaciones, progreso);
    const listaEstado = (estado, titulo) => {
      const filas = detalle.filter(fila => fila.estado === estado);
      return crear('details', { clase: 'tarjeta', 'data-estado': estado },
        crear('summary', { texto: `${titulo} (${filas.length})` }),
        filas.length ? tabla(['Evaluación', 'Pregunta', 'Dominio'], filas.map(fila => [fila.evaluacion.nombre, fila.pregunta.enunciado, `${fila.dominio} %`])) : crear('p', { clase: 'suave', texto: 'Ninguna.' }));
    };
    const dias = minutosPorDia(propias, 7);
    const porEvaluacion = evaluaciones.map(actual => ({ rotulo: actual.nombre, valor: resumir([actual], progreso, []).dominio }))
      .map(fila => ({ ...fila, texto: `${fila.valor} %` }));

    zona.replaceChildren(
      campo('Mostrar', selector([['', 'Todas las evaluaciones'], ...todas.map(actual => [actual.id, actual.nombre])], evaluacion?.id ?? '', async id => { elegida = id; await pintar(); zona.querySelector('select')?.focus(); })),
      crear('div', { clase: 'rejilla', 'data-cifras': '' },
        cifra(String(resumen.evaluaciones), 'Evaluaciones'),
        cifra(`${resumen.practicadas} / ${resumen.preguntas}`, 'Preguntas practicadas'),
        cifra(`${resumen.dominio} %`, 'Dominio'),
        cifra(formatearDuracion(resumen.segundos), 'Tiempo de estudio')),
      ayudaContextual('dominio y refuerzo', 'El dominio va de 0 a 100 y cambia con tus autoevaluaciones. «Requieren refuerzo» son las de poco dominio o falladas la última vez.'),
      graficoBarras('Dominio por evaluación', porEvaluacion, 100),
      graficoBarras('Autoevaluaciones acumuladas', [
        { rotulo: '✓ Correctas', valor: resumen.correcta, texto: String(resumen.correcta), clase: 'barra-bien' },
        { rotulo: '◐ Parciales', valor: resumen.parcial, texto: String(resumen.parcial), clase: 'barra-parcial' },
        { rotulo: '✗ Incorrectas', valor: resumen.incorrecta, texto: String(resumen.incorrecta), clase: 'barra-mal' }
      ]),
      graficoBarras('Minutos de estudio, últimos 7 días', dias.map(dia => ({ rotulo: dia.dia.split('-').reverse().slice(0, 2).join('-'), valor: dia.minutos, texto: `${dia.minutos} min` }))),
      listaEstado('pendiente', 'Preguntas pendientes'),
      listaEstado('refuerzo', 'Requieren refuerzo'),
      crear('h2', { texto: 'Historial de sesiones' }),
      propias.length
        ? tabla(['Fecha', 'Evaluación', 'Modo', 'Duración', 'Resultado'], propias.slice(0, 50).map(sesion => [
          new Date(sesion.inicio).toLocaleString('es'), sesion.evaluacionNombre, modos[sesion.modo] ?? sesion.modo, formatearDuracion(sesion.segundos), resultadosDe(sesion)]))
        : crear('p', { clase: 'suave', texto: 'Aún no hay sesiones registradas.' }),
      evaluacion
        ? crear('div', { clase: 'fila' }, boton('Reiniciar progreso de esta evaluación', async () => {
          if (!await confirmar({ titulo: 'Reiniciar progreso', mensaje: `Se borrarán el progreso y el historial de «${evaluacion.nombre}». Las preguntas y grabaciones se conservan.`, aceptar: 'Reiniciar', peligro: true })) return;
          await repositorio.reiniciarProgreso(evaluacion.id);
          await pintar();
          avisar('Progreso reiniciado.');
        }, { clase: 'boton-peligro' }))
        : crear('p', { clase: 'suave', texto: 'Elige una evaluación para reiniciar su progreso.' }));
  }

  vista.append(crear('h1', { texto: 'Mi progreso' }), zona);
  await pintar();
}
