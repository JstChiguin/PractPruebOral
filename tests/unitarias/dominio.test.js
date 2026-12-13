import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizarEvaluacion, duplicarEvaluacion, filtrarEvaluaciones, preguntasPracticables, limpiarTexto } from '../../src/dominio/modelo.js';
import { aplicarPractica, progresoInicial, estadoPregunta } from '../../src/dominio/calificaciones.js';
import { resumir, minutosPorDia } from '../../src/dominio/estadisticas.js';
import { serializar, interpretarJson, interpretarCsv, interpretarTexto, interpretarArchivo, evitarNombresRepetidos, ArchivoInvalido } from '../../src/dominio/intercambio.js';
import { normalizarAjustes } from '../../src/datos/ajustes.js';
import { ejemplos } from '../../src/datos/ejemplos.js';

const base = () => normalizarEvaluacion({
  nombre: 'Historia ficticia',
  asignatura: 'Historia',
  idioma: 'es-ES',
  preguntas: [{ tema: 'U1', enunciado: '¿Uno?', respuestas: [{ texto: 'Sí' }] }, { enunciado: '¿Dos?', activa: false }, { enunciado: '' }]
}, false);

test('normaliza entradas, ignora campos desconocidos y conserva el texto como texto', () => {
  const evaluacion = normalizarEvaluacion(JSON.parse('{"nombre":"  <img src=x onerror=alert(1)>\\u0000 ","__proto__":{"malo":true},"idioma":"javascript:alert(1)","preguntas":[null,"x",{"enunciado":"a\\u202Eb"}],"extra":1}'), false);
  assert.equal(evaluacion.nombre, '<img src=x onerror=alert(1)>');
  assert.equal(evaluacion.idioma, 'es-ES');
  assert.equal(evaluacion.preguntas.length, 1);
  assert.equal(evaluacion.preguntas[0].enunciado, 'ab');
  assert.equal(evaluacion.malo, undefined);
  assert.equal(evaluacion.extra, undefined);
  assert.equal(limpiarTexto({}, 10), '');
});

test('duplica con identificadores nuevos sin alterar el original', () => {
  const original = base();
  const copia = duplicarEvaluacion(original);
  assert.notEqual(copia.id, original.id);
  assert.notEqual(copia.preguntas[0].id, original.preguntas[0].id);
  assert.notEqual(copia.preguntas[0].respuestas[0].id, original.preguntas[0].respuestas[0].id);
  assert.equal(copia.nombre, 'Historia ficticia (copia)');
  assert.equal(original.nombre, 'Historia ficticia');
});

test('busca sin acentos, filtra por asignatura y omite preguntas inactivas o vacías', () => {
  const evaluacion = base();
  assert.equal(filtrarEvaluaciones([evaluacion], { texto: 'HISTORIA' }).length, 1);
  assert.equal(filtrarEvaluaciones([evaluacion], { texto: 'química' }).length, 0);
  assert.equal(filtrarEvaluaciones([evaluacion], { asignatura: 'Inglés' }).length, 0);
  assert.equal(preguntasPracticables(evaluacion).length, 1);
  assert.equal(preguntasPracticables(evaluacion, 'U2').length, 0);
});

test('el dominio sube, baja y distingue pendientes, refuerzo y dominadas', () => {
  let progreso = progresoInicial('a', 'b');
  assert.equal(estadoPregunta(undefined), 'pendiente');
  assert.equal(estadoPregunta(aplicarPractica(progreso, '')), 'practicada');
  for (let vez = 0; vez < 3; vez += 1) progreso = aplicarPractica(progreso, 'correcta');
  assert.equal(progreso.dominio, 100);
  assert.equal(estadoPregunta(progreso), 'dominada');
  progreso = aplicarPractica(progreso, 'incorrecta');
  assert.equal(estadoPregunta(progreso), 'refuerzo');
  assert.equal(aplicarPractica(progresoInicial('a', 'b'), 'toString').practicas, 1);
});

test('resume el progreso y agrupa el tiempo por día', () => {
  const evaluacion = base();
  const registro = aplicarPractica(progresoInicial(evaluacion.id, evaluacion.preguntas[0].id), 'parcial');
  const ahora = new Date(2030, 0, 10, 12).getTime();
  const resumen = resumir([evaluacion], [registro], [{ inicio: ahora, segundos: 120 }]);
  assert.deepEqual([resumen.preguntas, resumen.practicadas, resumen.parcial, resumen.refuerzo, resumen.segundos], [1, 1, 1, 1, 120]);
  assert.deepEqual(minutosPorDia([{ inicio: ahora, segundos: 120 }], 2, ahora).map(dia => dia.minutos), [0, 2]);
});

test('exporta sin identificadores, progreso ni grabaciones y vuelve a importar', () => {
  const original = base();
  const contenido = serializar([{ ...original, progreso: [1], grabaciones: [2] }], 'evaluacion');
  assert.doesNotMatch(contenido, /progreso|grabaciones|enBucle|"id"/);
  const [importada] = interpretarJson(contenido);
  assert.notEqual(importada.id, original.id);
  assert.equal(importada.preguntas[0].respuestas[0].texto, 'Sí');
  assert.equal(importada.preguntas[1].activa, false);
});

test('rechaza archivos incorrectos, de otra versión o con tamaños excesivos', () => {
  const valido = { formato: 'practprueboral', version: 1, evaluaciones: [{ nombre: 'n', preguntas: [] }] };
  const casos = [
    'no es json',
    '[]',
    JSON.stringify({ ...valido, formato: 'otro' }),
    JSON.stringify({ ...valido, version: 2 }),
    JSON.stringify({ ...valido, evaluaciones: [] }),
    JSON.stringify({ ...valido, evaluaciones: [{ preguntas: [] }] }),
    JSON.stringify({ ...valido, evaluaciones: [{ nombre: 'n' }] }),
    JSON.stringify({ ...valido, evaluaciones: [{ nombre: 'n', preguntas: [{ enunciado: 5 }] }] }),
    JSON.stringify({ ...valido, evaluaciones: [{ nombre: 'n', preguntas: [{ enunciado: 'x'.repeat(2001) }] }] }),
    JSON.stringify({ ...valido, evaluaciones: [{ nombre: 'n', preguntas: Array(1001).fill({}) }] }),
    JSON.stringify({ ...valido, evaluaciones: [{ nombre: 'n', preguntas: [{ respuestas: 'x' }] }] })
  ];
  for (const caso of casos) assert.throws(() => interpretarJson(caso), ArchivoInvalido, caso.slice(0, 80));
  assert.throws(() => interpretarArchivo('a.exe', 'x'), ArchivoInvalido);
});

test('importa CSV con comillas, separador punto y coma y respuestas múltiples', () => {
  const preguntas = interpretarCsv('﻿Tema;Pregunta;Respuesta;Traducción\r\nU1;"¿Qué; ""es""?";"Línea 1\nLínea 2";t\r\nU1;"¿Qué; ""es""?";Otra;\r\n');
  assert.equal(preguntas.length, 1);
  assert.equal(preguntas[0].enunciado, '¿Qué; "es"?');
  assert.deepEqual(preguntas[0].respuestas.map(respuesta => respuesta.texto), ['Línea 1\nLínea 2', 'Otra']);
  assert.throws(() => interpretarCsv('a,b\n1,2'), ArchivoInvalido);
  assert.throws(() => interpretarCsv('pregunta\n"sin cerrar'), ArchivoInvalido);
  assert.throws(() => interpretarCsv('pregunta,respuesta\n,x'), ArchivoInvalido);
});

test('importa texto estructurado y explica los errores', () => {
  const preguntas = interpretarTexto('TEMA: A\nP: ¿Uno?\nI: instrucción\nR: primera\nsigue\nPR: pron\nTR: trad\nR: segunda\nP: Sin respuesta');
  assert.equal(preguntas.length, 2);
  assert.equal(preguntas[0].respuestas[0].texto, 'primera\nsigue');
  assert.equal(preguntas[0].respuestas[0].pronunciacion, 'pron');
  assert.equal(preguntas[0].instruccion, 'instrucción');
  assert.throws(() => interpretarTexto('R: sin pregunta'), ArchivoInvalido);
  assert.throws(() => interpretarTexto('texto libre'), ArchivoInvalido);
});

test('nunca repite nombres al importar', () => {
  const nombres = evitarNombresRepetidos([{ nombre: 'A' }, { nombre: 'A' }], ['A']).map(evaluacion => evaluacion.nombre);
  assert.deepEqual(nombres, ['A (importada)', 'A (importada 2)']);
});

test('los ejemplos son válidos y los ajustes manipulados vuelven a valores seguros', () => {
  for (const ejemplo of ejemplos) assert.ok(preguntasPracticables(normalizarEvaluacion(ejemplo, false)).length >= 2);
  const ajustes = normalizarAjustes({ tema: 'x', velocidad: 99, vocesEnLinea: 'sí', tiempoRespuesta: -1, voces: { es: 5 } });
  assert.deepEqual([ajustes.tema, ajustes.velocidad, ajustes.vocesEnLinea, ajustes.tiempoRespuesta, ajustes.voces], ['auto', 0.85, false, 30, {}]);
});
