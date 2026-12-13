import { preguntasPracticables } from './modelo.js';
import { claveProgreso, estadoPregunta } from './calificaciones.js';

export function detallarPreguntas(evaluaciones, progreso) {
  const porClave = new Map(progreso.map(registro => [registro.clave, registro]));
  return evaluaciones.flatMap(evaluacion => preguntasPracticables(evaluacion).map(pregunta => {
    const registro = porClave.get(claveProgreso(evaluacion.id, pregunta.id));
    return { evaluacion, pregunta, registro, estado: estadoPregunta(registro), dominio: registro?.dominio ?? 0 };
  }));
}

export function resumir(evaluaciones, progreso, sesiones) {
  const detalle = detallarPreguntas(evaluaciones, progreso);
  const contar = estado => detalle.filter(fila => fila.estado === estado).length;
  const sumar = nombre => detalle.reduce((total, fila) => total + (fila.registro?.[nombre] ?? 0), 0);
  return {
    evaluaciones: evaluaciones.length,
    preguntas: detalle.length,
    practicadas: detalle.length - contar('pendiente'),
    pendientes: contar('pendiente'),
    refuerzo: contar('refuerzo'),
    correcta: sumar('correcta'),
    parcial: sumar('parcial'),
    incorrecta: sumar('incorrecta'),
    dominio: detalle.length ? Math.round(detalle.reduce((total, fila) => total + fila.dominio, 0) / detalle.length) : 0,
    segundos: sesiones.reduce((total, sesion) => total + sesion.segundos, 0)
  };
}

export function claveDia(marca) {
  const fecha = new Date(marca);
  return [fecha.getFullYear(), fecha.getMonth() + 1, fecha.getDate()].map(parte => String(parte).padStart(2, '0')).join('-');
}

export function minutosPorDia(sesiones, dias = 7, ahora = Date.now()) {
  const hoy = new Date(ahora);
  return Array.from({ length: dias }, (_, indice) => {
    const clave = claveDia(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - (dias - 1 - indice), 12).getTime());
    const segundos = sesiones.filter(sesion => claveDia(sesion.inicio) === clave).reduce((total, sesion) => total + sesion.segundos, 0);
    return { dia: clave, minutos: Math.round(segundos / 6) / 10 };
  });
}

export function formatearDuracion(segundos) {
  if (segundos < 60) return `${segundos} s`;
  const minutos = Math.floor(segundos / 60);
  return minutos < 60 ? `${minutos} min` : `${Math.floor(minutos / 60)} h ${minutos % 60} min`;
}
