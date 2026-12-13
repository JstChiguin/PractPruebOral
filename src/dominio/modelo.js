export const limites = Object.freeze({
  nombre: 120,
  asignatura: 80,
  descripcion: 1000,
  tema: 80,
  etiqueta: 80,
  instruccion: 500,
  enunciado: 2000,
  respuesta: 20000,
  preguntas: 1000,
  respuestas: 30
});

export const idiomas = Object.freeze([
  ['en-US', 'Inglés (Estados Unidos)'],
  ['en-GB', 'Inglés (Reino Unido)'],
  ['es-ES', 'Español (España)'],
  ['es-US', 'Español (Latinoamérica)'],
  ['fr-FR', 'Francés'],
  ['pt-BR', 'Portugués (Brasil)'],
  ['pt-PT', 'Portugués (Portugal)'],
  ['de-DE', 'Alemán'],
  ['it-IT', 'Italiano'],
  ['zh-CN', 'Chino mandarín']
]);

const patronIdioma = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8}){0,2}$/;
const patronId = /^[A-Za-z0-9-]{8,64}$/;

export function limpiarTexto(valor, maximo, multilinea = false) {
  if (typeof valor !== 'string') return '';
  const normalizado = valor.normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F-\u009F‪-‮⁦-⁩]/g, '');
  const texto = multilinea ? normalizado : normalizado.replace(/\s+/g, ' ');
  return texto.trim().slice(0, maximo);
}

export function crearId() {
  if (globalThis.crypto.randomUUID) return globalThis.crypto.randomUUID();
  return [...globalThis.crypto.getRandomValues(new Uint8Array(16))].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

const esObjeto = valor => valor !== null && typeof valor === 'object' && !Array.isArray(valor);
const conservarId = (id, conservar) => (conservar && typeof id === 'string' && patronId.test(id) ? id : crearId());
const listaDe = (valor, maximo) => (Array.isArray(valor) ? valor.filter(esObjeto).slice(0, maximo) : []);

export function normalizarRespuesta(datos = {}, conservar = true) {
  return {
    id: conservarId(datos.id, conservar),
    texto: limpiarTexto(datos.texto, limites.respuesta, true),
    pronunciacion: limpiarTexto(datos.pronunciacion, limites.respuesta, true),
    traduccion: limpiarTexto(datos.traduccion, limites.respuesta, true)
  };
}

export function normalizarPregunta(datos = {}, conservar = true) {
  return {
    id: conservarId(datos.id, conservar),
    tema: limpiarTexto(datos.tema, limites.tema),
    etiqueta: limpiarTexto(datos.etiqueta, limites.etiqueta),
    enunciado: limpiarTexto(datos.enunciado, limites.enunciado, true),
    pronunciacion: limpiarTexto(datos.pronunciacion, limites.enunciado, true),
    traduccion: limpiarTexto(datos.traduccion, limites.enunciado, true),
    instruccion: limpiarTexto(datos.instruccion, limites.instruccion, true),
    traduccionInstruccion: limpiarTexto(datos.traduccionInstruccion, limites.instruccion, true),
    activa: datos.activa !== false,
    enBucle: datos.enBucle !== false,
    respuestas: listaDe(datos.respuestas, limites.respuestas).map(respuesta => normalizarRespuesta(respuesta, conservar))
  };
}

export function normalizarEvaluacion(datos = {}, conservar = true, ahora = Date.now()) {
  const marca = valor => (conservar && Number.isFinite(valor) ? valor : ahora);
  return {
    id: conservarId(datos.id, conservar),
    nombre: limpiarTexto(datos.nombre, limites.nombre) || 'Evaluación sin nombre',
    asignatura: limpiarTexto(datos.asignatura, limites.asignatura),
    descripcion: limpiarTexto(datos.descripcion, limites.descripcion, true),
    fecha: typeof datos.fecha === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(datos.fecha) ? datos.fecha : '',
    idioma: typeof datos.idioma === 'string' && patronIdioma.test(datos.idioma) ? datos.idioma : 'es-ES',
    creada: marca(datos.creada),
    modificada: marca(datos.modificada),
    preguntas: listaDe(datos.preguntas, limites.preguntas).map(pregunta => normalizarPregunta(pregunta, conservar))
  };
}

export function duplicarEvaluacion(evaluacion, ahora = Date.now()) {
  return normalizarEvaluacion({ ...evaluacion, nombre: `${evaluacion.nombre} (copia)` }, false, ahora);
}

export function preguntasPracticables(evaluacion, tema = '') {
  return evaluacion.preguntas.filter(pregunta => pregunta.activa && pregunta.enunciado && (!tema || pregunta.tema === tema));
}

export function temasDe(evaluacion) {
  return [...new Set(evaluacion.preguntas.map(pregunta => pregunta.tema).filter(Boolean))];
}

export function sinAcentos(texto) {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es');
}

export function filtrarEvaluaciones(evaluaciones, { texto = '', asignatura = '' } = {}) {
  const buscado = sinAcentos(texto.trim());
  return evaluaciones.filter(evaluacion =>
    (!asignatura || evaluacion.asignatura === asignatura)
    && (!buscado || sinAcentos(`${evaluacion.nombre} ${evaluacion.asignatura} ${evaluacion.descripcion}`).includes(buscado)));
}
