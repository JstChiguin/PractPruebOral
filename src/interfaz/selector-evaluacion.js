import { crear } from './dom.js';
import { campo, selector, estadoVacio, enlaceBoton } from './componentes.js';
import { preguntasPracticables } from '../dominio/modelo.js';

export async function prepararPractica(vista, parametro, contexto, titulo, ruta) {
  vista.append(crear('h1', { texto: titulo }));
  const evaluaciones = await contexto.repositorio.listarEvaluaciones();
  if (!evaluaciones.length) {
    vista.append(estadoVacio('Todavía no tienes evaluaciones. Crea una o usa los ejemplos ficticios.', enlaceBoton('Ir a Mis evaluaciones', '#/evaluaciones', 'boton boton-primario')));
    return null;
  }
  const evaluacion = evaluaciones.find(actual => actual.id === parametro)
    ?? evaluaciones.find(actual => actual.id === contexto.ajustes.evaluacionActiva)
    ?? evaluaciones[0];
  if (contexto.ajustes.evaluacionActiva !== evaluacion.id) await contexto.guardarAjustes({ evaluacionActiva: evaluacion.id });
  vista.append(campo('Evaluación', selector(evaluaciones.map(actual => [actual.id, actual.nombre]), evaluacion.id, async id => {
    await contexto.guardarAjustes({ evaluacionActiva: id });
    if (parametro) window.location.hash = `#/${ruta}/${id}`;
    else contexto.recargar();
  })));
  if (!preguntasPracticables(evaluacion).length) {
    vista.append(estadoVacio('Esta evaluación no tiene preguntas activas con enunciado.', enlaceBoton('Editar preguntas', `#/editar/${evaluacion.id}`, 'boton boton-primario')));
    return null;
  }
  return evaluacion;
}
