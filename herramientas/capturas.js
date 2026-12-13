import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { crearServidor } from './servidor.js';

const destino = path.join(path.dirname(fileURLToPath(import.meta.url)), '../docs/capturas');
const servidor = crearServidor();
await new Promise(listo => servidor.listen(0, '127.0.0.1', listo));
const origen = `http://localhost:${servidor.address().port}`;
const navegador = await chromium.launch({ channel: process.env.NAVEGADOR || 'chrome' });

async function preparar(opciones) {
  const contexto = await navegador.newContext({ locale: 'es-CL', ...opciones });
  const pagina = await contexto.newPage();
  await pagina.goto(`${origen}/#/evaluaciones`);
  await pagina.getByRole('button', { name: 'Omitir' }).click();
  await pagina.getByRole('button', { name: 'Agregar ejemplos ficticios' }).click();
  await pagina.locator('article[data-evaluacion]').nth(2).waitFor();
  return pagina;
}

async function capturar(pagina, ruta, nombre, accion) {
  await pagina.evaluate(valor => { window.location.hash = `#/${valor}`; }, ruta);
  await pagina.locator(`#contenido[data-lista="${ruta}"]`).waitFor();
  await accion?.(pagina);
  await pagina.locator('.aviso').first().waitFor({ state: 'detached', timeout: 10000 }).catch(() => {});
  await pagina.evaluate(() => window.scrollTo(0, 0));
  await pagina.screenshot({ path: path.join(destino, `${nombre}.png`) });
}

await mkdir(destino, { recursive: true });
const escritorio = await preparar({ viewport: { width: 1280, height: 800 }, colorScheme: 'dark' });
await capturar(escritorio, 'evaluaciones', 'evaluaciones');
await capturar(escritorio, 'estudio', 'estudio', pagina => pagina.getByLabel('Evaluación', { exact: true }).selectOption({ label: 'Ejemplo · Oral de inglés' }));
await capturar(escritorio, 'examen', 'examen', async pagina => {
  await pagina.getByRole('button', { name: 'Comenzar examen' }).click();
  await pagina.getByRole('button', { name: 'Revelar respuesta' }).click();
  await pagina.getByRole('button', { name: 'Correcta', exact: true }).click();
});
await capturar(escritorio, 'progreso', 'progreso');
const movil = await preparar({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: 'light' });
await capturar(movil, 'memorizacion', 'movil-memorizacion', async pagina => {
  await pagina.getByLabel('Evaluación', { exact: true }).selectOption({ label: 'Ejemplo · El ciclo del agua' });
  await pagina.getByRole('button', { name: 'Comenzar' }).click();
});

const nuevo = await navegador.newContext({ viewport: { width: 1280, height: 800 }, locale: 'es-CL', colorScheme: 'dark' });
const guia = await nuevo.newPage();
await guia.goto(`${origen}/`);
await guia.getByRole('button', { name: 'Siguiente' }).click();
await guia.getByRole('button', { name: 'Siguiente' }).click();
await guia.locator('.guia-tarjeta[data-paso="crear"]').waitFor();
await guia.screenshot({ path: path.join(destino, 'guia.png') });

await navegador.close();
servidor.closeAllConnections();
servidor.close();
console.log(`Capturas guardadas en ${destino}`);
