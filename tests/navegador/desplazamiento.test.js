import { test } from 'node:test';
import assert from 'node:assert/strict';
import { enNavegadores, ir, cargarEjemplos, elegirEvaluacion, sinProblemas } from './apoyo.js';

const rutas = ['inicio', 'evaluaciones', 'estudio', 'examen', 'memorizacion', 'simulacion', 'progreso', 'configuracion', 'ayuda', 'acerca'];
const subir = pagina => pagina.getByRole('button', { name: 'Volver al inicio de la página' });
const bajar = pagina => pagina.getByRole('button', { name: 'Ir al final de la página' });

const asentar = pagina => pagina.evaluate(() => new Promise(listo => requestAnimationFrame(() => requestAnimationFrame(listo))));

async function irA(pagina, fraccion) {
  await pagina.evaluate(parte => window.scrollTo({ top: (document.documentElement.scrollHeight - window.innerHeight) * parte, behavior: 'instant' }), fraccion);
  await asentar(pagina);
}

async function comprobarEstado(pagina, contexto) {
  await asentar(pagina);
  const { posicion, restante } = await pagina.evaluate(() => ({ posicion: window.scrollY, restante: document.documentElement.scrollHeight - window.innerHeight - window.scrollY }));
  assert.equal(await subir(pagina).isVisible(), posicion > 8, `subir ${contexto}`);
  assert.equal(await bajar(pagina).isVisible(), restante > 8, `bajar ${contexto}`);
}

const llegar = (pagina, extremo) => pagina.waitForFunction(destino => (destino === 'final'
  ? document.documentElement.scrollHeight - window.innerHeight - window.scrollY <= 2
  : window.scrollY <= 2), extremo);

function solapamientos() {
  const cruzan = (a, b) => a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom;
  const firma = document.getElementById('firma-autor').getBoundingClientRect();
  const botones = [...document.querySelectorAll('.boton-desplazamiento')].filter(boton => boton.checkVisibility({ visibilityProperty: true }));
  const problemas = [];
  for (const boton of botones) {
    const caja = boton.getBoundingClientRect();
    if (cruzan(caja, firma)) problemas.push('cubre la firma');
    if (caja.bottom > firma.top - 8) problemas.push('sin separación');
    if (caja.width < 44 || caja.height < 44) problemas.push('objetivo táctil pequeño');
    if (caja.right > document.documentElement.clientWidth || caja.left < document.documentElement.clientWidth / 2) problemas.push('fuera del lateral derecho');
    if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
      for (const control of document.querySelectorAll('.pie a, .pie button')) {
        if (cruzan(caja, control.getBoundingClientRect())) problemas.push(`cubre el pie: ${control.textContent}`);
      }
    }
  }
  return problemas;
}

function csvExtenso(cantidad) {
  const filas = Array.from({ length: cantidad }, (_, indice) => `Unidad ficticia;¿Pregunta de práctica número ${indice + 1}?;Respuesta ficticia número ${indice + 1}.`);
  return { name: 'extensa.csv', mimeType: 'text/csv', buffer: Buffer.from(`tema;pregunta;respuesta\n${filas.join('\n')}`) };
}

enNavegadores('desplazamiento vertical', entorno => {
  test('cada botón aparece solo si hace falta, en todas las secciones y tamaños', async () => {
    for (const [width, height] of [[1280, 800], [768, 1024], [390, 700], [320, 568]]) {
      const pagina = await entorno.abrir('', { viewport: { width, height }, colorScheme: width > 700 ? 'dark' : 'light' });
      await cargarEjemplos(pagina);
      for (const ruta of rutas) {
        await ir(pagina, ruta);
        for (const fraccion of [0, 0.5, 1]) {
          await irA(pagina, fraccion);
          await comprobarEstado(pagina, `${ruta} ${width}px ${fraccion}`);
          assert.deepEqual(await pagina.evaluate(solapamientos), [], `${ruta} ${width}px ${fraccion}`);
        }
      }
      sinProblemas(pagina);
      await pagina.context().close();
    }
  });

  test('reacciona al contenido que cambia sin desplazarse', async () => {
    const pagina = await entorno.abrir('#/ayuda', { viewport: { width: 1280, height: 1400 } });
    await comprobarEstado(pagina, 'ayuda plegada');
    assert.equal(await bajar(pagina).isVisible(), false);
    await pagina.evaluate(() => document.querySelectorAll('[data-tema-ayuda]').forEach(tema => { tema.open = true; }));
    await bajar(pagina).waitFor();
    await pagina.evaluate(() => document.querySelectorAll('[data-tema-ayuda]').forEach(tema => { tema.open = false; }));
    await bajar(pagina).waitFor({ state: 'hidden' });
    await pagina.setViewportSize({ width: 1280, height: 500 });
    await bajar(pagina).waitFor();
    sinProblemas(pagina);
  });

  test('en una evaluación extensa lleva a ambos extremos con suavidad y con teclado', async () => {
    const pagina = await entorno.abrir('#/evaluaciones', { viewport: { width: 390, height: 700 }, hasTouch: true });
    await pagina.locator('input[type="file"]').setInputFiles(csvExtenso(60));
    await pagina.getByRole('button', { name: 'Importar', exact: true }).click();
    await pagina.locator('article[data-evaluacion]').waitFor();
    await elegirEvaluacion(pagina, 'estudio', 'extensa');
    assert.ok(await pagina.evaluate(() => document.documentElement.scrollHeight > window.innerHeight * 5));
    await irA(pagina, 0);

    await pagina.evaluate(() => {
      const original = window.scrollTo.bind(window);
      window.modos = [];
      window.scrollTo = opciones => { window.modos.push(opciones.behavior); original(opciones); };
    });
    await bajar(pagina).tap();
    await llegar(pagina, 'final');
    await bajar(pagina).waitFor({ state: 'hidden' });
    await subir(pagina).focus();
    await pagina.keyboard.press('Enter');
    await llegar(pagina, 'inicio');
    await subir(pagina).waitFor({ state: 'hidden' });
    assert.equal(await pagina.evaluate(() => document.activeElement.dataset.desplazar), 'abajo');
    await pagina.keyboard.press('Space');
    await llegar(pagina, 'final');
    assert.deepEqual(await pagina.evaluate(() => window.modos.filter(Boolean).slice(-3)), ['smooth', 'smooth', 'smooth']);
    sinProblemas(pagina);
  });

  test('respeta el movimiento reducido del sistema', async () => {
    const pagina = await entorno.abrir('#/ayuda', { viewport: { width: 390, height: 500 }, reducedMotion: 'reduce' });
    await bajar(pagina).waitFor();
    const posicion = await pagina.evaluate(() => {
      document.querySelector('[data-desplazar="abajo"]').click();
      return document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
    });
    assert.ok(posicion <= 2, 'el salto debe ser inmediato');
    sinProblemas(pagina);
  });

  test('no compite con la guía de bienvenida y la firma se conserva', async () => {
    const pagina = await entorno.abrir('', { primeraVisita: true, viewport: { width: 320, height: 568 } });
    await pagina.locator('.guia-tarjeta').waitFor();
    assert.equal(await subir(pagina).isVisible() || await bajar(pagina).isVisible(), false);
    await pagina.getByRole('button', { name: 'Omitir' }).click();
    await bajar(pagina).waitFor();
    assert.equal(await pagina.locator('#firma-autor .firma-texto').textContent(), 'by Chiguin');
    assert.deepEqual(await pagina.evaluate(solapamientos), []);
    sinProblemas(pagina);
  });
});
