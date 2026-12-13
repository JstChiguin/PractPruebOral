import { crear, boton } from '../dom.js';
import { campo, selector, estadoVacio, enlaceBoton, confirmar, avisar } from '../componentes.js';
import { normalizarEvaluacion, duplicarEvaluacion, filtrarEvaluaciones } from '../../dominio/modelo.js';
import { ayudaContextual } from '../ayuda-contextual.js';
import { ejemplos } from '../../datos/ejemplos.js';
import { accionesIntercambio, exportarUna } from '../intercambio.js';

export async function vistaEvaluaciones(vista, parametro, contexto) {
  const { repositorio } = contexto;
  let evaluaciones = [];
  const filtro = { texto: '', asignatura: '' };
  const lista = crear('div', {});
  const zonaFiltro = crear('div', {});
  const busqueda = crear('input', { type: 'search', placeholder: 'Nombre, asignatura o descripción', al: { input: evento => { filtro.texto = evento.target.value; pintar(); } } });

  async function crearNueva() {
    const nueva = await repositorio.guardarEvaluacion(normalizarEvaluacion({ nombre: 'Nueva evaluación', idioma: 'es-ES' }));
    window.location.hash = `#/editar/${nueva.id}`;
  }

  async function cargarEjemplos() {
    const nombres = new Set((await repositorio.listarEvaluaciones()).map(evaluacion => evaluacion.nombre));
    const faltantes = ejemplos.filter(ejemplo => !nombres.has(ejemplo.nombre));
    for (const ejemplo of faltantes) await repositorio.guardarEvaluacion(normalizarEvaluacion(ejemplo, false));
    await actualizar();
    avisar(faltantes.length ? 'Se agregaron los ejemplos ficticios.' : 'Los ejemplos ya están en tu lista.');
  }

  async function eliminar(evaluacion) {
    const aceptado = await confirmar({
      titulo: 'Eliminar evaluación',
      mensaje: `Se eliminará «${evaluacion.nombre}» con sus preguntas, progreso, historial y grabaciones. No se puede deshacer.`,
      aceptar: 'Eliminar',
      peligro: true
    });
    if (!aceptado) return;
    await repositorio.eliminarEvaluacion(evaluacion.id);
    await actualizar();
    avisar('Evaluación eliminada.');
  }

  function tarjeta(evaluacion) {
    const fecha = evaluacion.fecha ? ` · Fecha: ${evaluacion.fecha.split('-').reverse().join('-')}` : '';
    return crear('article', { clase: 'tarjeta', 'data-evaluacion': evaluacion.id },
      crear('p', { clase: 'etiqueta', texto: evaluacion.asignatura || 'Sin asignatura' }),
      crear('h3', { texto: evaluacion.nombre }),
      evaluacion.descripcion ? crear('p', { clase: 'suave preformateado', texto: evaluacion.descripcion }) : null,
      crear('p', { clase: 'suave', texto: `${evaluacion.preguntas.length} preguntas${fecha}` }),
      crear('div', { clase: 'fila' },
        enlaceBoton('Editar', `#/editar/${evaluacion.id}`, 'boton boton-primario'),
        enlaceBoton('Estudiar', `#/estudio/${evaluacion.id}`),
        boton('Duplicar', async () => { await repositorio.guardarEvaluacion(duplicarEvaluacion(evaluacion)); await actualizar(); avisar('Evaluación duplicada.'); }),
        boton('Exportar', () => exportarUna(evaluacion)),
        boton('Eliminar', () => eliminar(evaluacion), { clase: 'boton-peligro' })));
  }

  function pintar() {
    const visibles = filtrarEvaluaciones(evaluaciones, filtro);
    if (!evaluaciones.length) lista.replaceChildren(estadoVacio('No hay evaluaciones guardadas.', boton('Crear desde cero', crearNueva, { clase: 'boton-primario' }), boton('Usar ejemplos ficticios', cargarEjemplos)));
    else if (!visibles.length) lista.replaceChildren(estadoVacio('Ninguna evaluación coincide con la búsqueda.'));
    else lista.replaceChildren(...visibles.map(tarjeta));
  }

  async function actualizar() {
    evaluaciones = await repositorio.listarEvaluaciones();
    const asignaturas = [...new Set(evaluaciones.map(evaluacion => evaluacion.asignatura).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
    if (!asignaturas.includes(filtro.asignatura)) filtro.asignatura = '';
    zonaFiltro.replaceChildren(campo('Asignatura', selector([['', 'Todas'], ...asignaturas.map(nombre => [nombre, nombre])], filtro.asignatura, valor => { filtro.asignatura = valor; pintar(); })));
    pintar();
  }

  vista.append(
    crear('h1', { texto: 'Mis evaluaciones' }),
    crear('div', { clase: 'fila' },
      boton('Nueva evaluación', crearNueva, { clase: 'boton-primario', 'data-guia': 'nueva' }),
      boton('Agregar ejemplos ficticios', cargarEjemplos, { 'data-guia': 'ejemplos' }),
      ...accionesIntercambio(contexto, actualizar),
      ayudaContextual('importar y exportar', 'Exporta para respaldar o compartir, sin progreso ni grabaciones. Al importar se agregan copias: nada se reemplaza.')),
    crear('div', { clase: 'rejilla' }, campo('Buscar', busqueda), zonaFiltro),
    lista);
  await actualizar();
}
