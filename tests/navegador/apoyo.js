import { before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { crearServidor } from '../../herramientas/servidor.js';

export const navegadores = ['chrome', 'msedge'];

function leerOrigenDesplegado() {
  const direccion = process.env.ORIGEN_PRUEBAS;
  if (!direccion) return null;
  const { protocol, origin } = new URL(direccion);
  if (protocol !== 'https:') throw new Error('ORIGEN_PRUEBAS debe ser una dirección HTTPS');
  return origin;
}

export const origenDesplegado = leerOrigenDesplegado();
export const soloLocal = origenDesplegado ? 'usa el servidor local' : false;
export const soloDesplegado = origenDesplegado ? false : 'requiere un sitio desplegado';

function simularVoz() {
  const hablado = [];
  let ultimo = null;
  const voces = ['en-US', 'es-ES', 'fr-FR'].map(lang => ({ name: `Voz ${lang}`, lang, localService: true }));
  window.__hablado = hablado;
  window.__terminarFrase = () => ultimo?.onend?.();
  window.__automatico = false;
  window.SpeechSynthesisUtterance = class {
    constructor(texto) {
      this.text = texto;
    }
  };
  Object.defineProperty(window, 'speechSynthesis', {
    value: {
      getVoices: () => voces,
      addEventListener() {},
      cancel() {},
      speak(mensaje) {
        ultimo = mensaje;
        hablado.push({ texto: mensaje.text, idioma: mensaje.lang, velocidad: mensaje.rate });
        if (window.__automatico) window.setTimeout(() => mensaje.onend?.(), 30);
      }
    }
  });
}

export function enNavegadores(titulo, definir) {
  for (const canal of navegadores) {
    describe(`${titulo} [${canal}]`, () => {
      const entorno = { canal };
      let servidor;
      let navegador;
      const contextos = [];

      before(async () => {
        entorno.origen = origenDesplegado;
        if (!origenDesplegado) {
          servidor = crearServidor();
          await new Promise(listo => servidor.listen(0, '127.0.0.1', listo));
          entorno.origen = `http://localhost:${servidor.address().port}`;
        }
        navegador = await chromium.launch({ channel: canal, args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
      });

      after(async () => {
        await Promise.all(contextos.map(contexto => contexto.close()));
        await navegador?.close();
        servidor?.closeAllConnections();
        servidor?.close();
      });

      entorno.abrir = async (ruta = '', opciones = {}) => {
        const { primeraVisita, ...ajustesContexto } = opciones;
        const contexto = await navegador.newContext({ viewport: { width: 1280, height: 800 }, locale: 'es-CL', acceptDownloads: true, ...ajustesContexto });
        contextos.push(contexto);
        contexto.setDefaultTimeout(10000);
        await contexto.addInitScript(simularVoz);
        const pagina = await contexto.newPage();
        pagina.problemas = [];
        pagina.peticiones = [];
        pagina.on('pageerror', error => pagina.problemas.push(error.message));
        pagina.on('console', mensaje => { if (['error', 'warning'].includes(mensaje.type())) pagina.problemas.push(mensaje.text()); });
        pagina.on('request', peticion => pagina.peticiones.push(peticion.url()));
        await pagina.goto(`${entorno.origen}/${ruta}`);
        await esperarVista(pagina);
        if (!opciones.primeraVisita) await omitirGuia(pagina);
        return pagina;
      };

      definir(entorno);
    });
  }
}

export const esperarVista = (pagina, nombre) => pagina.locator(nombre ? `#contenido[data-lista="${nombre}"]` : '#contenido[data-lista]').waitFor();

export async function omitirGuia(pagina) {
  await pagina.getByRole('button', { name: 'Omitir' }).click();
  await pagina.locator('.guia-tarjeta').waitFor({ state: 'detached' });
  await pagina.reload();
  await esperarVista(pagina);
}

export async function ir(pagina, nombre) {
  await pagina.evaluate(destino => { window.location.hash = `#/${destino}`; }, nombre);
  await esperarVista(pagina, nombre.split('/')[0]);
}

export async function cargarEjemplos(pagina) {
  await ir(pagina, 'evaluaciones');
  await pagina.getByRole('button', { name: 'Agregar ejemplos ficticios' }).click();
  await pagina.locator('article[data-evaluacion]').nth(2).waitFor();
}

export async function elegirEvaluacion(pagina, ruta, nombre) {
  await ir(pagina, ruta);
  await pagina.getByLabel('Evaluación', { exact: true }).selectOption({ label: nombre });
  await esperarVista(pagina, ruta);
}

export const textosHablados = pagina => pagina.evaluate(() => window.__hablado.map(frase => frase.texto));

export async function terminarFrase(pagina) {
  const antes = await pagina.evaluate(() => window.__hablado.length);
  await pagina.evaluate(() => window.__terminarFrase());
  await pagina.waitForFunction(cantidad => window.__hablado.length > cantidad, antes);
}

export function sinProblemas(pagina) {
  assert.deepEqual(pagina.problemas, []);
}
