import { estadoPregunta } from './calificaciones.js';

export const niveles = Object.freeze([
  ['0', 'Tarjeta: respuesta oculta'],
  ['1', 'Fácil: oculta el 25 %'],
  ['2', 'Medio: oculta el 50 %'],
  ['3', 'Difícil: oculta el 75 %'],
  ['4', 'Experto: oculta todas las palabras']
]);

export const repeticionesMaximas = 3;

export function dividirPalabras(texto, idioma) {
  const segmentador = new Intl.Segmenter(idioma, { granularity: 'word' });
  return [...segmentador.segment(texto)].map(({ segment, isWordLike }) => ({ texto: segment, esPalabra: Boolean(isWordLike) }));
}

function dispersar(semilla) {
  let valor = 2166136261;
  for (const caracter of semilla) valor = Math.imul(valor ^ caracter.codePointAt(0), 16777619);
  return valor >>> 0;
}

export function indicesOcultos(partes, nivel, semilla) {
  const palabras = partes.flatMap((parte, indice) => (parte.esPalabra ? [indice] : []));
  const cantidad = Math.ceil(palabras.length * Math.min(4, Math.max(0, nivel)) / 4);
  const orden = palabras.sort((a, b) => dispersar(`${semilla}:${a}`) - dispersar(`${semilla}:${b}`));
  return new Set(orden.slice(0, cantidad));
}

const prioridad = { refuerzo: 0, pendiente: 1, practicada: 2, dominada: 3 };

export function priorizar(preguntas, progresoPorPregunta) {
  const clave = pregunta => {
    const progreso = progresoPorPregunta.get(pregunta.id);
    return prioridad[estadoPregunta(progreso)] * 1000 + (progreso?.dominio ?? 0);
  };
  return [...preguntas].sort((a, b) => clave(a) - clave(b));
}

export function reencolar(cola, elemento, calificacion, repeticiones) {
  if (calificacion === 'correcta' || repeticiones >= repeticionesMaximas) return cola;
  const posicion = Math.min(calificacion === 'incorrecta' ? 2 : 4, cola.length);
  return [...cola.slice(0, posicion), elemento, ...cola.slice(posicion)];
}
