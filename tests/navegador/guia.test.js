import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { enNavegadores, esperarVista, ir, cargarEjemplos, sinProblemas } from './apoyo.js';

const version = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')).version;
const identificadores = ['bienvenida', 'secciones', 'crear', 'preguntas', 'estudio', 'examen', 'memorizacion', 'simulacion', 'progreso', 'intercambio', 'ayuda'];
const tarjeta = pagina => pagina.locator('.guia-tarjeta');
const enPaso = (pagina, id) => pagina.locator(`.guia-tarjeta[data-paso="${id}"]`).waitFor();
const pulsar = (pagina, nombre) => tarjeta(pagina).getByRole('button', { name: nombre, exact: true }).click();

async function recargar(pagina) {
  await pagina.reload();
  await esperarVista(pagina);
}

function inspeccionar(esperada) {
  const firma = document.getElementById('firma-autor');
  const guia = document.querySelector('.guia-tarjeta');
  const foco = document.querySelector('.guia-foco');
  const problemas = [];
  if (firma?.querySelector('.firma-texto')?.textContent !== 'by Chiguin') problemas.push('texto');
  if (firma.querySelector('#version').textContent !== `v${esperada}`) problemas.push('version');
  if (!firma.checkVisibility({ opacityProperty: true, visibilityProperty: true })) problemas.push('oculta');
  const a = firma.getBoundingClientRect();
  const b = guia.getBoundingClientRect();
  if (a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom) problemas.push('tapada por la guía');
  const nivel = elemento => Number(getComputedStyle(elemento).zIndex);
  if (nivel(firma) <= Math.max(nivel(guia), nivel(foco))) problemas.push('debajo de la guía');
  if (b.left < 0 || b.top < 0 || b.right > document.documentElement.clientWidth || b.bottom > window.innerHeight) problemas.push('guía fuera de pantalla');
  return problemas;
}

enNavegadores('guía y ayuda', entorno => {
  test('aparece solo en la primera visita y se recuerda al omitirla', async () => {
    const pagina = await entorno.abrir('', { primeraVisita: true });
    await enPaso(pagina, 'bienvenida');
    assert.match(await tarjeta(pagina).textContent(), /Paso 1 de 11/);
    assert.equal(await tarjeta(pagina).getByRole('button', { name: 'Anterior' }).isDisabled(), true);
    await pulsar(pagina, 'Omitir');
    await tarjeta(pagina).waitFor({ state: 'detached' });
    await recargar(pagina);
    await pagina.waitForTimeout(400);
    assert.equal(await tarjeta(pagina).count(), 0);
    sinProblemas(pagina);
  });

  test('recorre elementos reales hacia delante y atrás, finaliza, persiste y se puede repetir', async () => {
    const pagina = await entorno.abrir('', { primeraVisita: true });
    await enPaso(pagina, 'bienvenida');
    for (const [indice, id] of identificadores.entries()) {
      await enPaso(pagina, id);
      assert.match(await tarjeta(pagina).textContent(), new RegExp(`Paso ${indice + 1} de 11`));
      assert.equal(await tarjeta(pagina).locator('progress').getAttribute('value'), String(indice + 1));
      assert.equal(await pagina.locator('.guia-foco').isVisible(), id !== 'bienvenida', id);
      if (indice < identificadores.length - 1) await pulsar(pagina, 'Siguiente');
    }
    await pulsar(pagina, 'Anterior');
    await enPaso(pagina, 'intercambio');
    await pulsar(pagina, 'Siguiente');
    await enPaso(pagina, 'ayuda');
    assert.equal(await tarjeta(pagina).getByRole('button', { name: 'Siguiente' }).count(), 0);
    await pulsar(pagina, 'Finalizar');
    await tarjeta(pagina).waitFor({ state: 'detached' });
    await recargar(pagina);
    await pagina.waitForTimeout(400);
    assert.equal(await tarjeta(pagina).count(), 0);

    await ir(pagina, 'progreso');
    assert.match(await pagina.locator('main').textContent(), /Crea una evaluación y practica/);
    await pagina.getByRole('button', { name: 'Ayuda', exact: true }).click();
    await pagina.getByRole('button', { name: 'Volver a ver la guía' }).click();
    await enPaso(pagina, 'bienvenida');
    await pulsar(pagina, 'Siguiente');
    await enPaso(pagina, 'secciones');
    await pulsar(pagina, 'Omitir');
    await esperarVista(pagina, 'progreso');
    sinProblemas(pagina);
  });

  test('no bloquea la aplicación, no crea datos y se cierra al navegar por cuenta propia', async () => {
    const pagina = await entorno.abrir('', { primeraVisita: true });
    await enPaso(pagina, 'bienvenida');
    await pagina.getByRole('link', { name: 'Mis evaluaciones' }).click();
    await tarjeta(pagina).waitFor({ state: 'detached' });
    await esperarVista(pagina, 'evaluaciones');
    await pagina.getByText('No hay evaluaciones guardadas.').waitFor();
    await recargar(pagina);
    await pagina.waitForTimeout(400);
    assert.equal(await tarjeta(pagina).count(), 0);
    sinProblemas(pagina);
  });

  test('con evaluaciones resalta los controles de práctica sin modificar el progreso', async () => {
    const pagina = await entorno.abrir();
    await pagina.clock.install();
    await cargarEjemplos(pagina);
    await pagina.getByRole('button', { name: 'Ayuda', exact: true }).click();
    await pagina.getByRole('button', { name: 'Volver a ver la guía' }).click();
    for (const id of identificadores.slice(0, -1)) {
      await enPaso(pagina, id);
      if (id === 'preguntas') assert.equal(await pagina.locator('[data-vista="editar"]').count(), 1);
      if (id === 'estudio') await pagina.clock.fastForward('02:00');
      await pulsar(pagina, 'Siguiente');
    }
    await enPaso(pagina, 'ayuda');
    await pulsar(pagina, 'Finalizar');
    await ir(pagina, 'progreso');
    await pagina.getByText('Aún no hay sesiones registradas.').waitFor();
    sinProblemas(pagina);
  });

  test('funciona con teclado y es accesible', async () => {
    const pagina = await entorno.abrir('', { primeraVisita: true });
    await enPaso(pagina, 'bienvenida');
    const dialogo = pagina.getByRole('dialog', { name: 'Te damos la bienvenida' });
    assert.equal(await dialogo.getAttribute('aria-modal'), 'false');
    assert.equal(await pagina.evaluate(() => document.activeElement.textContent), 'Siguiente');
    await pagina.keyboard.press('Enter');
    await enPaso(pagina, 'secciones');
    await pagina.keyboard.press('Shift+Tab');
    assert.equal(await pagina.evaluate(() => document.activeElement.textContent), 'Anterior');
    await pagina.keyboard.press('Enter');
    await enPaso(pagina, 'bienvenida');
    await pagina.keyboard.press('Escape');
    await tarjeta(pagina).waitFor({ state: 'detached' });

    const ayuda = pagina.getByRole('button', { name: 'Ayuda', exact: true });
    await ayuda.focus();
    await pagina.keyboard.press('Enter');
    assert.equal(await ayuda.getAttribute('aria-expanded'), 'true');
    await pagina.keyboard.press('Escape');
    assert.equal(await ayuda.getAttribute('aria-expanded'), 'false');
    sinProblemas(pagina);
  });

  test('la firma permanece visible y sin tapar en todos los pasos, pantallas y temas', async () => {
    for (const colorScheme of ['dark', 'light']) {
      for (const [width, height] of [[1280, 800], [390, 844], [320, 568]]) {
        const pagina = await entorno.abrir('', { primeraVisita: true, colorScheme, viewport: { width, height } });
        for (const id of identificadores) {
          await enPaso(pagina, id);
          assert.deepEqual(await pagina.evaluate(inspeccionar, version), [], `${id} ${width}px ${colorScheme}`);
          if (id !== 'ayuda') await pulsar(pagina, 'Siguiente');
        }
        sinProblemas(pagina);
        await pagina.context().close();
      }
    }
  });

  test('el centro de ayuda y las ayudas contextuales explican cada función', async () => {
    const pagina = await entorno.abrir();
    await pagina.getByRole('button', { name: 'Ayuda', exact: true }).click();
    await pagina.getByRole('link', { name: 'Centro de ayuda' }).click();
    await esperarVista(pagina, 'ayuda');
    assert.equal(await pagina.locator('[data-tema-ayuda]').count(), 12);
    await pagina.getByText('Importar y exportar', { exact: true }).click();
    await pagina.getByText('Importar nunca reemplaza').waitFor();

    await cargarEjemplos(pagina);
    for (const ruta of ['evaluaciones', 'estudio', 'examen', 'memorizacion', 'simulacion', 'progreso', 'configuracion']) {
      await ir(pagina, ruta);
      const control = pagina.locator('main .boton-ayuda').first();
      const nota = pagina.locator('main .nota-ayuda').first();
      assert.equal(await nota.isVisible(), false, ruta);
      await control.click();
      assert.equal(await nota.isVisible(), true, ruta);
      await pagina.keyboard.press('Escape');
      assert.equal(await nota.isVisible(), false, ruta);
    }
    sinProblemas(pagina);
  });
});
