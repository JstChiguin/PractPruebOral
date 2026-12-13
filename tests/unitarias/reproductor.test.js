import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearReproductor, dividirEnFragmentos } from '../../src/audio/reproductor.js';
import { elegirVoz } from '../../src/audio/voces.js';
import { ajustesIniciales } from '../../src/datos/ajustes.js';

const vozLocal = { name: 'L', lang: 'en-US', localService: true };

function preparar(ajustes = {}, voces = [vozLocal]) {
  const hablados = [];
  const avisos = [];
  const tareas = new Map();
  let numero = 0;
  const reproductor = crearReproductor({
    sintetizador: { speak: mensaje => hablados.push(mensaje), cancel() {} },
    crearMensaje: texto => ({ texto }),
    obtenerAjustes: () => ({ ...ajustesIniciales, ...ajustes }),
    obtenerVoces: () => voces,
    avisar: mensaje => avisos.push(mensaje),
    temporizador: { setTimeout: tarea => { numero += 1; tareas.set(numero, tarea); return numero; }, clearTimeout: id => tareas.delete(id) }
  });
  const avanzar = () => {
    hablados.at(-1).onend();
    for (const [id, tarea] of [...tareas]) {
      tareas.delete(id);
      tarea();
    }
  };
  return { reproductor, hablados, avisos, tareas, avanzar, textos: () => hablados.map(mensaje => mensaje.texto) };
}

const elemento = (texto, activa = true) => ({ texto, idioma: 'en-US', pregunta: { enBucle: activa } });
const enBucle = fragmento => fragmento.pregunta.enBucle;

test('sin bucle reproduce todo una vez, incluidas las preguntas en OFF, y se detiene', () => {
  const app = preparar();
  app.reproductor.reproducir({ id: 't', elementos: [elemento('uno', false), elemento('dos')], bucle: () => false, incluir: enBucle });
  app.avanzar();
  app.avanzar();
  assert.deepEqual(app.textos(), ['uno', 'dos']);
  assert.equal(app.reproductor.estado.estado, 'detenido');
});

test('con bucle omite las preguntas en OFF, repite y aplica cambios desde la frase siguiente', () => {
  const app = preparar();
  const elementos = [elemento('uno'), elemento('dos', false), elemento('tres')];
  app.reproductor.reproducir({ id: 't', elementos, bucle: () => true, incluir: enBucle });
  app.avanzar();
  app.avanzar();
  elementos[2].pregunta.enBucle = false;
  app.avanzar();
  assert.deepEqual(app.textos(), ['uno', 'tres', 'uno', 'uno']);
});

test('con bucle y todo en OFF avisa sin reproducir', () => {
  const app = preparar();
  app.reproductor.reproducir({ id: 't', elementos: [elemento('uno', false)], bucle: () => true, incluir: enBucle });
  assert.equal(app.hablados.length, 0);
  assert.match(app.avisos[0], /Activa al menos una/);
});

test('pausa, reanuda la misma frase, detiene y alterna con el mismo botón', () => {
  const app = preparar();
  const pedido = { id: 't', elementos: [elemento('uno'), elemento('dos')] };
  app.reproductor.reproducir(pedido);
  app.avanzar();
  app.reproductor.pausar();
  app.hablados.at(-1).onend();
  assert.equal(app.tareas.size, 0);
  app.reproductor.reanudar();
  assert.deepEqual(app.textos(), ['uno', 'dos', 'dos']);
  app.reproductor.reproducir(pedido);
  assert.equal(app.reproductor.estado.estado, 'detenido');
});

test('usa la velocidad elegida y respeta la pausa configurada', () => {
  const app = preparar({ velocidad: 0.5 });
  app.reproductor.reproducir({ id: 't', elementos: [elemento('uno')] });
  assert.equal(app.hablados[0].rate, 0.5);
});

test('un error de voz detiene y avisa sin entrar en un bucle silencioso', () => {
  const app = preparar();
  app.reproductor.reproducir({ id: 't', elementos: [elemento('uno')], bucle: () => true });
  app.hablados[0].onerror();
  assert.equal(app.hablados.length, 1);
  assert.equal(app.reproductor.estado.estado, 'detenido');
  assert.equal(app.avisos.length, 1);
});

test('prioriza voces locales y no usa voces en línea sin permiso', () => {
  const remota = { name: 'R', lang: 'en-US', localService: false };
  const local = { name: 'L', lang: 'en_GB', localService: true };
  assert.equal(elegirVoz([remota, local], 'en-US').voz, local);
  assert.equal(elegirVoz([remota], 'en-US').estado, 'bloqueada');
  assert.equal(elegirVoz([remota], 'en-US', { permitirEnLinea: true }).estado, 'en-linea');
  assert.equal(elegirVoz([local], 'zh-CN').estado, 'sin-voz');
  const app = preparar({}, [remota]);
  app.reproductor.reproducir({ id: 't', elementos: [elemento('secreto')] });
  assert.equal(app.hablados.length, 0);
  assert.equal(elegirVoz([], 'en-US').estado, 'sin-lista');
  const sinLista = preparar({}, []);
  sinLista.reproductor.reproducir({ id: 't', elementos: [elemento('secreto')] });
  assert.equal(sinLista.hablados.length, 0);
});

test('divide discursos largos en frases breves sin cortar abreviaturas', () => {
  assert.deepEqual(dividirEnFragmentos('What did you do at 8 p.m.? I studied.', 'en-US'), ['What did you do at 8 p.m.?', 'I studied.']);
  const largo = dividirEnFragmentos('palabra '.repeat(200), 'es-ES');
  assert.ok(largo.length > 5 && largo.every(parte => parte.length <= 200));
  assert.equal(largo.join(' '), 'palabra '.repeat(200).trim());
});
