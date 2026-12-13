import { crearCronometro } from '../dominio/sesiones.js';
import { avisar } from './componentes.js';

export function iniciarSesion(contexto, evaluacion, modo) {
  const inicio = Date.now();
  const duranteGuia = contexto.guiaActiva;
  const cronometro = crearCronometro();
  const resultados = new Map();
  let cerrada = false;
  const alCambiarVisibilidad = () => (document.hidden ? cronometro.pausar() : cronometro.continuar());
  document.addEventListener('visibilitychange', alCambiarVisibilidad);
  const fallo = () => avisar('No se pudo guardar el progreso.');

  return {
    resultados,
    anotar(preguntaId, calificacion = '') {
      const repetida = resultados.has(preguntaId) && !calificacion;
      if (repetida) return Promise.resolve();
      resultados.set(preguntaId, calificacion);
      return contexto.repositorio.registrarPractica(evaluacion.id, preguntaId, calificacion).catch(fallo);
    },
    async cerrar() {
      if (cerrada) return;
      cerrada = true;
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
      const segundos = cronometro.segundos();
      if (!resultados.size && (modo !== 'estudio' || duranteGuia || segundos < 30)) return;
      await contexto.repositorio.guardarSesion({
        evaluacionId: evaluacion.id,
        evaluacionNombre: evaluacion.nombre,
        modo,
        inicio,
        segundos,
        resultados: [...resultados].map(([preguntaId, calificacion]) => ({ preguntaId, calificacion }))
      }).catch(fallo);
    }
  };
}
