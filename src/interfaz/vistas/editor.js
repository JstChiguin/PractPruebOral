import { crear, boton } from '../dom.js';
import { campo, selector, casilla, estadoVacio, enlaceBoton, confirmar, avisar } from '../componentes.js';
import { limites, normalizarPregunta, normalizarRespuesta, temasDe } from '../../dominio/modelo.js';
import { ayudaContextual } from '../ayuda-contextual.js';
import { opcionesIdioma } from '../idiomas.js';
import { ConflictoEdicion } from '../../datos/repositorio.js';

function mover(lista, indice, paso) {
  const destino = indice + paso;
  if (destino < 0 || destino >= lista.length) return false;
  [lista[indice], lista[destino]] = [lista[destino], lista[indice]];
  return true;
}

export async function vistaEditor(vista, id, { repositorio, voces }) {
  let evaluacion = await repositorio.obtenerEvaluacion(id);
  if (!evaluacion) {
    vista.append(crear('h1', { texto: 'Evaluación no encontrada' }), estadoVacio('Puede que haya sido eliminada.', enlaceBoton('Volver a Mis evaluaciones', '#/evaluaciones')));
    return undefined;
  }

  const abiertas = new Set();
  const estado = crear('p', { clase: 'suave', role: 'status', texto: 'Los cambios se guardan automáticamente.' });
  const zonaPreguntas = crear('div', {});
  const temas = crear('datalist', { id: 'temas-disponibles' });
  let pendiente = null;
  let cola = Promise.resolve();
  let bloqueado = false;

  function guardar() {
    window.clearTimeout(pendiente);
    pendiente = null;
    if (bloqueado) return cola;
    cola = cola.then(async () => {
      if (bloqueado) return;
      try {
        const guardada = await repositorio.guardarEvaluacion(evaluacion, { esperada: evaluacion.modificada });
        evaluacion.modificada = guardada.modificada;
        estado.textContent = 'Guardado';
      } catch (error) {
        bloqueado = error instanceof ConflictoEdicion;
        estado.textContent = bloqueado
          ? 'No se guardó: la evaluación cambió en otra pestaña. Recarga la página para continuar.'
          : 'No se pudo guardar. Puede que el almacenamiento del navegador esté lleno.';
        avisar(estado.textContent);
      }
    });
    return cola;
  }

  function programarGuardado() {
    estado.textContent = 'Guardando…';
    window.clearTimeout(pendiente);
    pendiente = window.setTimeout(guardar, 350);
  }

  function texto(destino, propiedad, rotulo, maximo, multilinea = false, extra = {}) {
    const control = crear(multilinea ? 'textarea' : 'input', {
      maxlength: maximo,
      valor: destino[propiedad],
      name: propiedad,
      al: { input: evento => { destino[propiedad] = evento.target.value; programarGuardado(); } },
      ...extra
    });
    return campo(rotulo, control);
  }

  function bloqueRespuesta(pregunta, respuesta, indice) {
    return crear('fieldset', { clase: 'tarjeta', 'data-respuesta': '' },
      crear('legend', { texto: `Respuesta ${indice + 1}` }),
      texto(respuesta, 'texto', 'Texto de la respuesta', limites.respuesta, true),
      texto(respuesta, 'pronunciacion', 'Pronunciación escrita (opcional)', limites.respuesta, true),
      texto(respuesta, 'traduccion', 'Traducción (opcional)', limites.respuesta, true),
      crear('div', { clase: 'fila' },
        boton('↑ Subir', () => { if (mover(pregunta.respuestas, indice, -1)) cambiarEstructura(); }),
        boton('↓ Bajar', () => { if (mover(pregunta.respuestas, indice, 1)) cambiarEstructura(); }),
        boton('Quitar respuesta', async () => {
          const conContenido = respuesta.texto || respuesta.pronunciacion || respuesta.traduccion;
          if (conContenido && !await confirmar({ titulo: 'Quitar respuesta', mensaje: 'Se perderá el texto de esta respuesta.', aceptar: 'Quitar', peligro: true })) return;
          pregunta.respuestas = pregunta.respuestas.filter(actual => actual.id !== respuesta.id);
          cambiarEstructura();
        }, { clase: 'boton-peligro' })));
  }

  function bloquePregunta(pregunta, indice) {
    const resumen = crear('summary', {});
    const titular = () => { resumen.textContent = `${indice + 1}. ${pregunta.enunciado || 'Pregunta sin enunciado'}${pregunta.activa ? '' : ' (desactivada)'}`; };
    titular();
    const contenido = crear('div', {});
    const detalle = crear('details', { clase: 'tarjeta', 'data-pregunta': pregunta.id }, resumen, contenido);

    function rellenar() {
      if (contenido.childElementCount) return;
      const enunciado = texto(pregunta, 'enunciado', 'Pregunta o título de la exposición', limites.enunciado, true);
      enunciado.addEventListener('input', titular);
      contenido.append(
        casilla('Activa (se incluye en la práctica)', pregunta.activa, valor => { pregunta.activa = valor; titular(); programarGuardado(); }),
        enunciado,
        texto(pregunta, 'tema', 'Tema o unidad (opcional)', limites.tema, false, { list: 'temas-disponibles' }),
        texto(pregunta, 'pronunciacion', 'Pronunciación escrita de la pregunta (opcional)', limites.enunciado, true),
        texto(pregunta, 'traduccion', 'Traducción de la pregunta (opcional)', limites.enunciado, true),
        crear('details', {},
          crear('summary', { texto: 'Instrucciones y etiqueta (opcional)' }),
          texto(pregunta, 'etiqueta', 'Etiqueta (por ejemplo, «Pregunta que te hacen»)', limites.etiqueta),
          texto(pregunta, 'instruccion', 'Instrucción', limites.instruccion, true),
          texto(pregunta, 'traduccionInstruccion', 'Traducción de la instrucción', limites.instruccion, true)),
        ...pregunta.respuestas.map((respuesta, posicion) => bloqueRespuesta(pregunta, respuesta, posicion)),
        crear('div', { clase: 'fila' },
          boton('+ Agregar respuesta', () => {
            if (pregunta.respuestas.length >= limites.respuestas) return avisar('Se alcanzó el máximo de respuestas.');
            pregunta.respuestas.push(normalizarRespuesta({}));
            cambiarEstructura();
          }),
          boton('↑ Subir pregunta', () => { if (mover(evaluacion.preguntas, indice, -1)) cambiarEstructura(); }),
          boton('↓ Bajar pregunta', () => { if (mover(evaluacion.preguntas, indice, 1)) cambiarEstructura(); }),
          boton('Eliminar pregunta', async () => {
            if (!await confirmar({ titulo: 'Eliminar pregunta', mensaje: 'Se eliminará la pregunta junto con su progreso y grabaciones.', aceptar: 'Eliminar', peligro: true })) return;
            evaluacion.preguntas = evaluacion.preguntas.filter(actual => actual.id !== pregunta.id);
            cambiarEstructura();
          }, { clase: 'boton-peligro' })));
    }

    detalle.addEventListener('toggle', () => {
      if (detalle.open) {
        abiertas.add(pregunta.id);
        rellenar();
      } else {
        abiertas.delete(pregunta.id);
      }
    });
    if (abiertas.has(pregunta.id)) {
      detalle.open = true;
      rellenar();
    }
    return detalle;
  }

  function pintarPreguntas() {
    temas.replaceChildren(...temasDe(evaluacion).map(tema => crear('option', { value: tema })));
    zonaPreguntas.replaceChildren(...(evaluacion.preguntas.length
      ? evaluacion.preguntas.map(bloquePregunta)
      : [estadoVacio('Aún no hay preguntas. Agrega la primera.')]));
  }

  function cambiarEstructura() {
    pintarPreguntas();
    estado.textContent = 'Guardando…';
    guardar();
  }

  function agregarPregunta() {
    if (evaluacion.preguntas.length >= limites.preguntas) return avisar('Se alcanzó el máximo de preguntas por evaluación.');
    const nueva = normalizarPregunta({});
    evaluacion.preguntas.push(nueva);
    abiertas.add(nueva.id);
    cambiarEstructura();
    zonaPreguntas.lastElementChild.querySelector('textarea')?.focus();
    return undefined;
  }

  vista.append(
    crear('h1', { texto: 'Editar evaluación' }),
    estado,
    texto(evaluacion, 'nombre', 'Nombre', limites.nombre),
    crear('div', { clase: 'rejilla' },
      texto(evaluacion, 'asignatura', 'Asignatura o carrera', limites.asignatura),
      campo('Fecha (opcional)', crear('input', { type: 'date', valor: evaluacion.fecha, al: { input: evento => { evaluacion.fecha = evento.target.value; programarGuardado(); } } })),
      campo('Idioma de reproducción', selector(opcionesIdioma(voces.listar(), evaluacion.idioma), evaluacion.idioma, valor => { evaluacion.idioma = valor; programarGuardado(); }))),
    texto(evaluacion, 'descripcion', 'Descripción (opcional)', limites.descripcion, true),
    crear('div', { clase: 'fila' }, crear('h2', { texto: 'Preguntas' }), ayudaContextual('preguntas activas y respuestas', 'Abre una pregunta para completarla. Si la desactivas no saldrá en la práctica. Varias respuestas se muestran como partes, útiles para exposiciones.')),
    temas,
    zonaPreguntas,
    crear('div', { clase: 'fila' },
      boton('+ Agregar pregunta', agregarPregunta, { clase: 'boton-primario', 'data-guia': 'agregar-pregunta' }),
      enlaceBoton('Estudiar', `#/estudio/${evaluacion.id}`),
      enlaceBoton('Volver', '#/evaluaciones')));
  pintarPreguntas();

  return async () => {
    if (pendiente !== null) guardar();
    await cola;
  };
}
