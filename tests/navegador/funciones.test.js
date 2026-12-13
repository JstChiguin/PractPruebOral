import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { enNavegadores, esperarVista, ir, cargarEjemplos, elegirEvaluacion, textosHablados, terminarFrase, sinProblemas } from './apoyo.js';

const oral = 'Ejemplo · Oral de inglés';
const ciencias = 'Ejemplo · El ciclo del agua';

enNavegadores('funciones', entorno => {
  test('crea, edita, reordena, persiste, busca, duplica y elimina evaluaciones', async () => {
    const pagina = await entorno.abrir('#/evaluaciones');
    await pagina.getByRole('button', { name: 'Crear desde cero' }).click();
    await esperarVista(pagina, 'editar');
    await pagina.getByLabel('Nombre', { exact: true }).fill('Biología ficticia');
    await pagina.getByLabel('Asignatura o carrera').fill('Biología');
    await pagina.getByLabel('Fecha (opcional)').fill('2030-05-20');
    for (const enunciado of ['Primera', 'Segunda']) {
      await pagina.getByRole('button', { name: '+ Agregar pregunta' }).click();
      await pagina.locator('details[data-pregunta]').last().locator('textarea[name="enunciado"]').fill(enunciado);
    }
    const segunda = pagina.locator('details[data-pregunta]').last();
    await segunda.getByRole('button', { name: '+ Agregar respuesta' }).click();
    await segunda.locator('textarea[name="texto"]').fill('Respuesta uno');
    await segunda.getByRole('button', { name: '+ Agregar respuesta' }).click();
    await segunda.locator('textarea[name="texto"]').nth(1).fill('Respuesta dos');
    await segunda.getByRole('button', { name: '↑ Subir pregunta' }).click();
    await pagina.getByText('Guardado', { exact: true }).waitFor();
    await pagina.reload();
    await esperarVista(pagina, 'editar');
    assert.deepEqual(await pagina.locator('details[data-pregunta] > summary').allTextContents(), ['1. Segunda', '2. Primera']);
    assert.equal(await pagina.getByLabel('Nombre', { exact: true }).inputValue(), 'Biología ficticia');
    await pagina.locator('details[data-pregunta] > summary').first().click();
    await pagina.locator('textarea[name="texto"]').nth(1).waitFor();
    assert.equal(await pagina.locator('textarea[name="texto"]').count(), 2);

    await ir(pagina, 'evaluaciones');
    await pagina.getByRole('button', { name: 'Duplicar' }).click();
    await pagina.locator('article[data-evaluacion]').nth(1).waitFor();
    await pagina.getByLabel('Buscar').fill('copia');
    assert.equal(await pagina.locator('article[data-evaluacion]').count(), 1);
    await pagina.getByRole('button', { name: 'Eliminar' }).click();
    await pagina.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click();
    assert.equal(await pagina.locator('article[data-evaluacion]').count(), 1);
    await pagina.getByRole('button', { name: 'Eliminar' }).click();
    await pagina.getByRole('dialog').getByRole('button', { name: 'Eliminar' }).click();
    await pagina.getByText('Ninguna evaluación coincide').waitFor();
    await pagina.getByLabel('Buscar').fill('biologia');
    assert.equal(await pagina.locator('article[data-evaluacion]').count(), 1);
    sinProblemas(pagina);
  });

  test('estudio: secuencia, velocidad, pausa, bucle con ON/OFF, apoyos y orden', async () => {
    const pagina = await entorno.abrir();
    await cargarEjemplos(pagina);
    await elegirEvaluacion(pagina, 'estudio', oral);
    assert.equal(await pagina.locator('[data-estudio]').count(), 3);
    await pagina.getByLabel('Velocidad de reproducción').selectOption('0.5');
    await pagina.getByRole('button', { name: '▶ Escuchar todo seguido' }).click();
    assert.deepEqual(await pagina.evaluate(() => window.__hablado.at(-1)), { texto: 'What are your plans for next summer?', idioma: 'en-US', velocidad: 0.5 });
    await terminarFrase(pagina);
    await pagina.getByRole('button', { name: '⏸ Pausar' }).click();
    await pagina.getByRole('button', { name: '▶ Reanudar' }).click();
    const hablados = await textosHablados(pagina);
    assert.equal(hablados.at(-1), hablados.at(-2));
    await pagina.getByRole('button', { name: '⏹ Detener' }).last().click();
    assert.equal(await pagina.getByRole('button', { name: '⏸ Pausar' }).isDisabled(), true);

    const interruptores = pagina.getByRole('switch');
    await interruptores.nth(0).click();
    await interruptores.nth(2).click();
    assert.equal(await interruptores.nth(0).textContent(), 'Bucle: OFF');
    await pagina.getByRole('button', { name: '🔁 Bucle desactivado' }).click();
    await pagina.getByRole('button', { name: '▶ Escuchar todo seguido' }).click();
    assert.match((await textosHablados(pagina)).at(-1), /yesterday/);
    await terminarFrase(pagina);
    await terminarFrase(pagina);
    await terminarFrase(pagina);
    assert.match((await textosHablados(pagina)).at(-1), /yesterday/);
    await interruptores.nth(1).click();
    await pagina.evaluate(() => window.__terminarFrase());
    await pagina.getByText('Activa al menos una pregunta').waitFor();

    await pagina.getByLabel('Ver pronunciación').uncheck();
    await pagina.locator('[data-pronunciacion]').first().waitFor({ state: 'detached' });
    await pagina.getByLabel('Ver traducción').uncheck();
    await pagina.locator('[data-traduccion]').first().waitFor({ state: 'detached' });
    await pagina.getByRole('button', { name: 'Orden: secuencial' }).click();
    assert.equal(await pagina.locator('[data-estudio]').count(), 3);

    await pagina.reload();
    await esperarVista(pagina, 'estudio');
    assert.deepEqual(await pagina.getByRole('switch').allTextContents(), ['Bucle: OFF', 'Bucle: OFF', 'Bucle: OFF']);
    assert.equal(await pagina.getByLabel('Velocidad de reproducción').inputValue(), '0.5');
    sinProblemas(pagina);
  });

  test('examen: oculta respuestas, califica, muestra resultados y repite incorrectas', async () => {
    const pagina = await entorno.abrir();
    await cargarEjemplos(pagina);
    await elegirEvaluacion(pagina, 'examen', ciencias);
    await pagina.getByRole('button', { name: 'Comenzar examen' }).click();
    for (const [indice, rotulo] of ['Incorrecta', 'Correcta', 'Parcialmente correcta'].entries()) {
      await pagina.getByText(`Pregunta ${indice + 1} de 3`).waitFor();
      assert.equal(await pagina.locator('[data-modelo]').count(), 0);
      await pagina.getByRole('button', { name: 'Revelar respuesta' }).click();
      assert.ok(await pagina.locator('[data-modelo]').count() > 0);
      await pagina.getByRole('button', { name: rotulo, exact: true }).click();
    }
    await pagina.locator('[data-resultados]').waitFor();
    assert.match(await pagina.locator('[data-resultados]').textContent(), /50 %.*Correctas: 1 · Parciales: 1 · Incorrectas: 1/);
    await pagina.getByRole('button', { name: 'Repetir solo las incorrectas' }).click();
    await pagina.getByText('Pregunta 1 de 1').waitFor();
    sinProblemas(pagina);
  });

  test('examen: el temporizador termina y deja preguntas sin calificar', async () => {
    const pagina = await entorno.abrir();
    await pagina.clock.install();
    await cargarEjemplos(pagina);
    await elegirEvaluacion(pagina, 'examen', ciencias);
    await pagina.getByLabel('Temporizador').selectOption('1');
    await pagina.getByRole('button', { name: 'Comenzar examen' }).click();
    await pagina.clock.fastForward('01:05');
    await pagina.getByText('Se acabó el tiempo.').waitFor();
    assert.match(await pagina.locator('[data-resultados]').textContent(), /Sin calificar: 3/);
  });

  test('memorización: oculta por niveles, da pistas, registra dominio y repite lo olvidado', async () => {
    const pagina = await entorno.abrir();
    await cargarEjemplos(pagina);
    await elegirEvaluacion(pagina, 'memorizacion', ciencias);
    await pagina.getByLabel('Dificultad').selectOption('4');
    await pagina.getByRole('button', { name: 'Comenzar' }).click();
    const ocultas = pagina.locator('.palabra-oculta');
    await ocultas.first().waitFor();
    const total = await ocultas.count();
    assert.ok(total > 3);
    await pagina.getByRole('button', { name: '💡 Pista' }).click();
    assert.equal(await ocultas.count(), total - 1);
    await pagina.getByRole('button', { name: 'Mostrar respuesta' }).click();
    assert.equal(await ocultas.count(), 0);
    await pagina.getByRole('button', { name: 'No la recordé' }).click();
    await pagina.getByText('Tarjetas por ver: 3').waitFor();
    for (let vez = 0; vez < 3; vez += 1) {
      await pagina.getByText(`Tarjetas por ver: ${3 - vez}`).waitFor();
      await pagina.getByRole('button', { name: 'La recordé', exact: true }).click();
    }
    await pagina.getByText('Ronda terminada').waitFor();
    assert.equal(await pagina.locator('[data-dominio] li').count(), 3);
    assert.match(await pagina.locator('[data-dominio]').textContent(), /34 % de dominio/);
    sinProblemas(pagina);
  });

  test('simulación: oculta la respuesta, cuenta el tiempo, graba, reproduce y elimina', async () => {
    const pagina = await entorno.abrir('', { permissions: ['microphone'] });
    await cargarEjemplos(pagina);
    await elegirEvaluacion(pagina, 'simulacion', ciencias);
    await pagina.getByLabel('Segundos para responder').fill('5');
    await pagina.getByRole('button', { name: 'Comenzar simulación' }).click();
    await pagina.getByText('Escucha la pregunta…').waitFor();
    assert.equal(await pagina.locator('[data-modelo]').count(), 0);
    assert.equal(await pagina.locator('.tarjeta .texto-principal').isVisible(), false);
    await pagina.evaluate(() => window.__terminarFrase());
    await pagina.getByText('Se acabó el tiempo').waitFor({ timeout: 9000 });
    await pagina.getByRole('button', { name: '🎙 Grabar mi respuesta' }).click();
    await pagina.getByRole('dialog').getByRole('button', { name: 'Permitir grabar' }).click();
    await pagina.getByText('● Grabando').waitFor();
    await pagina.waitForTimeout(600);
    await pagina.getByRole('button', { name: '⏹ Detener grabación' }).click();
    await pagina.getByText('Grabación guardada').waitFor();
    await pagina.getByRole('button', { name: 'Siguiente pregunta' }).click();
    await pagina.getByText('Pregunta 2 de 3').waitFor();
    await pagina.getByRole('button', { name: 'Terminar ahora' }).click();
    await pagina.locator('[data-revision]').first().waitFor();
    const sonido = pagina.locator('audio');
    assert.equal(await sonido.count(), 1);
    await pagina.waitForFunction(() => document.querySelector('audio').readyState >= 1);
    await pagina.getByRole('button', { name: 'Eliminar grabación' }).click();
    await pagina.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click();
    assert.equal(await sonido.count(), 1);
    await ir(pagina, 'configuracion');
    await pagina.getByText('Grabaciones de voz guardadas: 1.').waitFor();
    await pagina.getByRole('button', { name: 'Eliminar todas las grabaciones' }).click();
    await pagina.getByRole('dialog').getByRole('button', { name: 'Eliminar' }).click();
    await pagina.getByText('Grabaciones de voz guardadas: 0.').waitFor();
    sinProblemas(pagina);
  });

  test('progreso: cifras, historial y reinicio sin borrar preguntas', async () => {
    const pagina = await entorno.abrir();
    await cargarEjemplos(pagina);
    await elegirEvaluacion(pagina, 'examen', ciencias);
    await pagina.getByRole('button', { name: 'Comenzar examen' }).click();
    for (let vez = 0; vez < 3; vez += 1) {
      await pagina.getByRole('button', { name: 'Revelar respuesta' }).click();
      await pagina.getByRole('button', { name: 'Correcta', exact: true }).click();
    }
    await pagina.locator('[data-resultados]').waitFor();
    await ir(pagina, 'progreso');
    await pagina.getByLabel('Mostrar').selectOption({ label: ciencias });
    await pagina.getByText('3 / 3').waitFor();
    assert.match(await pagina.locator('tbody').last().textContent(), /Examen.*3 bien/);
    assert.ok(await pagina.locator('figure svg').count() >= 9);
    await pagina.getByRole('button', { name: 'Reiniciar progreso de esta evaluación' }).click();
    await pagina.getByRole('dialog').getByRole('button', { name: 'Reiniciar' }).click();
    await pagina.getByText('0 / 3').waitFor();
    await pagina.getByText('Aún no hay sesiones registradas.').waitFor();
    await ir(pagina, 'evaluaciones');
    assert.match(await pagina.locator('article[data-evaluacion]', { hasText: ciencias }).textContent(), /3 preguntas/);
    sinProblemas(pagina);
  });

  test('intercambio: exporta sin progreso, importa sin sobrescribir y rechaza archivos malos', async () => {
    const pagina = await entorno.abrir();
    await cargarEjemplos(pagina);
    const [descarga] = await Promise.all([pagina.waitForEvent('download'), pagina.getByRole('button', { name: 'Exportar respaldo' }).click()]);
    const respaldo = await readFile(await descarga.path(), 'utf8');
    assert.equal(JSON.parse(respaldo).evaluaciones.length, 3);
    assert.doesNotMatch(respaldo, /progreso|grabaci|sesiones|enBucle/);

    const subir = async (name, contenido) => pagina.locator('input[data-importar]').setInputFiles({ name, mimeType: 'text/plain', buffer: Buffer.from(contenido) });
    await subir('respaldo.json', respaldo);
    await pagina.getByRole('dialog').getByRole('button', { name: 'Importar' }).click();
    await pagina.locator('article[data-evaluacion]').nth(5).waitFor();
    assert.equal(await pagina.getByText('(importada)').count(), 3);

    await subir('unidad.csv', 'tema;pregunta;respuesta\nU1;¿Capital ficticia?;Villa Ejemplo\n');
    await pagina.getByRole('dialog').getByRole('button', { name: 'Importar' }).click();
    await pagina.getByRole('heading', { name: 'unidad' }).waitFor();

    for (const [nombre, contenido] of [['roto.json', '{'], ['ajeno.json', '{"a":1}'], ['gigante.json', ' '.repeat(5 * 1024 * 1024 + 1)], ['malo.csv', 'a,b\n1,2']]) {
      await subir(nombre, contenido);
      await pagina.getByRole('dialog').getByRole('heading', { name: 'No se pudo importar' }).waitFor();
      await pagina.getByRole('button', { name: 'Entendido' }).click();
    }
    assert.equal(await pagina.locator('article[data-evaluacion]').count(), 7);
    sinProblemas(pagina);
  });
});
