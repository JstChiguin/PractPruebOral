import { abrirAlmacen, borrarBase } from './almacen.js';
import { normalizarEvaluacion, crearId } from '../dominio/modelo.js';
import { aplicarPractica, claveProgreso, progresoInicial } from '../dominio/calificaciones.js';

export const grabacionesPorPregunta = 3;

export class ConflictoEdicion extends Error {}

function eliminarPorIndice(tabla, indice, valor, conservar = () => false) {
  tabla.index(indice).getAll(valor).onsuccess = evento => {
    for (const registro of evento.target.result) {
      if (!conservar(registro)) tabla.delete(registro[tabla.keyPath]);
    }
  };
}

function siExiste(abrir, evaluacionId, preguntaId, continuar) {
  abrir('evaluaciones').get(evaluacionId).onsuccess = evento => {
    const evaluacion = evento.target.result;
    if (evaluacion && (!preguntaId || evaluacion.preguntas.some(pregunta => pregunta.id === preguntaId))) continuar();
  };
}

export async function crearRepositorio(nombreBase, opciones) {
  const almacen = await abrirAlmacen(nombreBase, opciones);

  return {
    async listarEvaluaciones() {
      const lista = await almacen.listar('evaluaciones');
      return lista.sort((a, b) => b.modificada - a.modificada);
    },

    obtenerEvaluacion: id => (id ? almacen.obtener('evaluaciones', id) : Promise.resolve(undefined)),

    async guardarEvaluacion(evaluacion, { esperada } = {}) {
      const registro = normalizarEvaluacion(evaluacion);
      registro.modificada = Math.max(Date.now(), (esperada ?? 0) + 1);
      const vigentes = new Set(registro.preguntas.map(pregunta => pregunta.id));
      await almacen.transaccion(['evaluaciones', 'progreso', 'grabaciones'], 'readwrite', (abrir, entregar, cancelar) => {
        abrir('evaluaciones').get(registro.id).onsuccess = evento => {
          const anterior = evento.target.result;
          if (esperada !== undefined && anterior?.modificada !== esperada) {
            cancelar(new ConflictoEdicion('La evaluación cambió en otra pestaña o fue eliminada'));
            return;
          }
          abrir('evaluaciones').put(registro);
          const sigue = dato => vigentes.has(dato.preguntaId);
          eliminarPorIndice(abrir('progreso'), 'evaluacionId', registro.id, sigue);
          eliminarPorIndice(abrir('grabaciones'), 'evaluacionId', registro.id, sigue);
        };
      });
      return registro;
    },

    eliminarEvaluacion(id) {
      return almacen.transaccion(['evaluaciones', 'progreso', 'sesiones', 'grabaciones'], 'readwrite', abrir => {
        abrir('evaluaciones').delete(id);
        for (const tabla of ['progreso', 'sesiones', 'grabaciones']) eliminarPorIndice(abrir(tabla), 'evaluacionId', id);
      });
    },

    marcarBucle(evaluacionId, preguntaId, enBucle) {
      return almacen.transaccion(['evaluaciones'], 'readwrite', abrir => {
        const tabla = abrir('evaluaciones');
        tabla.get(evaluacionId).onsuccess = evento => {
          const evaluacion = evento.target.result;
          const pregunta = evaluacion?.preguntas.find(actual => actual.id === preguntaId);
          if (!pregunta) return;
          pregunta.enBucle = enBucle;
          tabla.put(evaluacion);
        };
      });
    },

    listarProgreso: evaluacionId => (evaluacionId ? almacen.listar('progreso', 'evaluacionId', evaluacionId) : almacen.listar('progreso')),

    registrarPractica(evaluacionId, preguntaId, calificacion) {
      return almacen.transaccion(['evaluaciones', 'progreso'], 'readwrite', abrir => {
        siExiste(abrir, evaluacionId, preguntaId, () => {
          const tabla = abrir('progreso');
          tabla.get(claveProgreso(evaluacionId, preguntaId)).onsuccess = evento => {
            tabla.put(aplicarPractica(evento.target.result ?? progresoInicial(evaluacionId, preguntaId), calificacion));
          };
        });
      });
    },

    reiniciarProgreso(evaluacionId) {
      return almacen.transaccion(['progreso', 'sesiones'], 'readwrite', abrir => {
        for (const tabla of ['progreso', 'sesiones']) eliminarPorIndice(abrir(tabla), 'evaluacionId', evaluacionId);
      });
    },

    guardarSesion(sesion) {
      return almacen.transaccion(['evaluaciones', 'sesiones'], 'readwrite', abrir => {
        siExiste(abrir, sesion.evaluacionId, '', () => abrir('sesiones').put({ id: crearId(), ...sesion }));
      });
    },

    async listarSesiones() {
      const lista = await almacen.listar('sesiones');
      return lista.sort((a, b) => b.inicio - a.inicio);
    },

    guardarGrabacion({ evaluacionId, preguntaId, audio }) {
      const preguntaClave = claveProgreso(evaluacionId, preguntaId);
      const registro = { id: crearId(), evaluacionId, preguntaId, preguntaClave, audio, fecha: Date.now() };
      return almacen.transaccion(['evaluaciones', 'grabaciones'], 'readwrite', (abrir, entregar) => {
        siExiste(abrir, evaluacionId, preguntaId, () => {
          const tabla = abrir('grabaciones');
          tabla.put(registro).onsuccess = () => {
            tabla.index('preguntaClave').getAll(preguntaClave).onsuccess = evento => {
              const antiguas = evento.target.result.sort((a, b) => b.fecha - a.fecha).slice(grabacionesPorPregunta);
              for (const antigua of antiguas) tabla.delete(antigua.id);
            };
          };
          entregar(registro);
        });
      });
    },

    async listarGrabaciones(evaluacionId, preguntaId) {
      const lista = await almacen.listar('grabaciones', 'preguntaClave', claveProgreso(evaluacionId, preguntaId));
      return lista.sort((a, b) => b.fecha - a.fecha);
    },

    eliminarGrabacion: id => almacen.eliminar('grabaciones', id),

    contarGrabaciones: () => almacen.contar('grabaciones'),

    eliminarGrabaciones: () => almacen.transaccion(['grabaciones'], 'readwrite', abrir => { abrir('grabaciones').clear(); }),

    async leerAjustes() {
      return (await almacen.obtener('ajustes', 'preferencias'))?.valor ?? {};
    },

    guardarAjustes: valor => almacen.guardar('ajustes', { clave: 'preferencias', valor }),

    async eliminarTodo() {
      almacen.cerrar();
      await borrarBase(nombreBase);
    },

    cerrar: () => almacen.cerrar()
  };
}
