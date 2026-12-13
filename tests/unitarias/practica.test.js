import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dividirPalabras, indicesOcultos, priorizar, reencolar } from '../../src/dominio/memorizacion.js';
import { barajar, ordenar, crearCronometro, resumirResultados } from '../../src/dominio/sesiones.js';

test('oculta palabras de forma progresiva y conserva el texto completo', () => {
  const texto = 'Uno, dos; tres cuatro cinco seis siete ocho.';
  const partes = dividirPalabras(texto, 'es-ES');
  assert.equal(partes.map(parte => parte.texto).join(''), texto);
  const niveles = [0, 1, 2, 3, 4].map(nivel => indicesOcultos(partes, nivel, 'semilla'));
  assert.deepEqual(niveles.map(conjunto => conjunto.size), [0, 2, 4, 6, 8]);
  for (let nivel = 1; nivel < 5; nivel += 1) assert.ok([...niveles[nivel - 1]].every(indice => niveles[nivel].has(indice)));
  assert.ok(dividirPalabras('我喜欢学习中文', 'zh-CN').filter(parte => parte.esPalabra).length > 2);
});

test('prioriza lo difícil y vuelve a encolar lo no recordado con un máximo', () => {
  const progreso = new Map([['a', { practicas: 3, ultima: 'correcta', dominio: 100 }], ['c', { practicas: 1, ultima: 'incorrecta', dominio: 0 }]]);
  assert.deepEqual(priorizar([{ id: 'a' }, { id: 'b' }, { id: 'c' }], progreso).map(pregunta => pregunta.id), ['c', 'b', 'a']);
  assert.deepEqual(reencolar([1, 2, 3], 9, 'incorrecta', 1), [1, 2, 9, 3]);
  assert.deepEqual(reencolar([], 9, 'parcial', 1), [9]);
  assert.deepEqual(reencolar([1], 9, 'correcta', 1), [1]);
  assert.deepEqual(reencolar([1], 9, 'incorrecta', 3), [1]);
});

test('ordena sin modificar el original', () => {
  const lista = [1, 2, 3, 4];
  assert.deepEqual(ordenar(lista, false), lista);
  assert.deepEqual(barajar(lista, () => 0), [2, 3, 4, 1]);
  assert.deepEqual(lista, [1, 2, 3, 4]);
});

test('el cronómetro descuenta las pausas y los resultados incluyen las sin calificar', () => {
  let reloj = 0;
  const cronometro = crearCronometro(() => reloj);
  reloj = 5000;
  cronometro.pausar();
  reloj = 60000;
  cronometro.continuar();
  reloj = 63000;
  assert.equal(cronometro.segundos(), 8);
  const grupos = resumirResultados([{ id: 'a' }, { id: 'b' }], new Map([['a', 'incorrecta']]));
  assert.deepEqual([grupos.incorrecta.length, grupos.sinCalificar.length], [1, 1]);
});
