export const calificaciones = Object.freeze({ correcta: 'Correcta', parcial: 'Parcialmente correcta', incorrecta: 'Incorrecta' });

export function claveProgreso(evaluacionId, preguntaId) {
  return `${evaluacionId}:${preguntaId}`;
}

export function progresoInicial(evaluacionId, preguntaId) {
  return { clave: claveProgreso(evaluacionId, preguntaId), evaluacionId, preguntaId, practicas: 0, correcta: 0, parcial: 0, incorrecta: 0, dominio: 0, ultima: '', fecha: 0 };
}

export function aplicarPractica(progreso, calificacion, ahora = Date.now()) {
  const siguiente = { ...progreso, practicas: progreso.practicas + 1, fecha: ahora };
  if (!Object.hasOwn(calificaciones, calificacion ?? '')) return siguiente;
  const dominios = {
    correcta: Math.min(100, progreso.dominio + 34),
    parcial: Math.min(66, progreso.dominio + 10),
    incorrecta: Math.max(0, progreso.dominio - 34)
  };
  siguiente[calificacion] += 1;
  siguiente.dominio = dominios[calificacion];
  siguiente.ultima = calificacion;
  return siguiente;
}

export function estadoPregunta(progreso) {
  if (!progreso || !progreso.practicas) return 'pendiente';
  if (!progreso.ultima) return 'practicada';
  return progreso.ultima === 'incorrecta' || progreso.dominio < 60 ? 'refuerzo' : 'dominada';
}
