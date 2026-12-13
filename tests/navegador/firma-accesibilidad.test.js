import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { enNavegadores, ir, cargarEjemplos, sinProblemas } from './apoyo.js';

const version = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')).version;
const rutas = ['inicio', 'evaluaciones', 'estudio', 'examen', 'memorizacion', 'simulacion', 'progreso', 'configuracion', 'ayuda', 'acerca'];
const pantallas = [[1440, 900], [768, 1024], [390, 844], [320, 568]];

function inspeccionarFirma(esperada) {
  const firma = document.getElementById('firma-autor');
  if (!firma) return ['ausente'];
  const problemas = [];
  const texto = firma.querySelector('.firma-texto');
  const numero = firma.querySelector('#version');
  if (texto?.textContent !== 'by Chiguin') problemas.push('texto');
  if (numero?.textContent !== `v${esperada}`) problemas.push('version');
  if (!texto || !numero) return problemas;
  for (const elemento of [firma, texto, numero]) {
    const visible = elemento.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    if (!visible || Number.parseFloat(getComputedStyle(elemento).fontSize) < 8) problemas.push('oculta');
  }
  const caja = firma.getBoundingClientRect();
  const derecha = document.documentElement.clientWidth - caja.right;
  const abajo = window.innerHeight - caja.bottom;
  if (getComputedStyle(firma).position !== 'fixed' || derecha < 0 || derecha > 24 || abajo < 0 || abajo > 24) problemas.push('posicion');
  if (numero.getBoundingClientRect().top < texto.getBoundingClientRect().bottom - 2) problemas.push('orden');
  const centro = elemento => { const marco = elemento.getBoundingClientRect(); return marco.left + marco.width / 2; };
  if (Math.abs(centro(texto) - centro(numero)) > 1) problemas.push('centrado');
  firma.style.pointerEvents = 'auto';
  const encima = document.elementFromPoint(caja.left + caja.width / 2, caja.top + caja.height / 2);
  firma.style.pointerEvents = '';
  if (!firma.contains(encima)) problemas.push('tapada');
  return [...new Set(problemas)];
}

function controlesTapadosPorLaFirma() {
  window.scrollTo(0, document.documentElement.scrollHeight);
  const firma = document.getElementById('firma-autor').getBoundingClientRect();
  return [...document.querySelectorAll('a[href], button, input, select, textarea, summary, .pie, .pie *')]
    .filter(control => control.checkVisibility())
    .filter(control => {
      const caja = control.getBoundingClientRect();
      return caja.width && caja.right > firma.left && caja.left < firma.right && caja.bottom > firma.top && caja.top < firma.bottom;
    })
    .map(control => control.textContent || control.tagName);
}

function revisarAccesibilidad() {
  const problemas = [];
  const visibles = selector => [...document.querySelectorAll(selector)].filter(elemento => elemento.checkVisibility());
  for (const control of visibles('input, select, textarea')) {
    if (!control.labels?.length && !control.getAttribute('aria-label')) problemas.push(`sin etiqueta: ${control.tagName}`);
  }
  for (const control of visibles('button, a[href]')) {
    if (!(control.getAttribute('aria-label') || control.textContent.trim())) problemas.push('control sin nombre');
  }
  if (visibles('main h1').length !== 1) problemas.push('debe haber un único h1');
  const ids = [...document.querySelectorAll('[id]')].map(elemento => elemento.id);
  if (new Set(ids).size !== ids.length) problemas.push('identificadores repetidos');
  if (document.documentElement.scrollWidth > document.documentElement.clientWidth) problemas.push('desbordamiento horizontal');

  const lienzo = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const color = valor => {
    lienzo.clearRect(0, 0, 1, 1);
    lienzo.fillStyle = valor;
    lienzo.fillRect(0, 0, 1, 1);
    return [...lienzo.getImageData(0, 0, 1, 1).data];
  };
  const luz = ([r, g, b]) => [r, g, b]
    .map(canal => canal / 255)
    .map(canal => (canal <= 0.04045 ? canal / 12.92 : ((canal + 0.055) / 1.055) ** 2.4))
    .reduce((total, canal, indice) => total + canal * [0.2126, 0.7152, 0.0722][indice], 0);
  const fondoDe = elemento => {
    for (let actual = elemento; actual; actual = actual.parentElement) {
      const fondo = color(getComputedStyle(actual).backgroundColor);
      if (fondo[3] > 200) return fondo;
    }
    return color(getComputedStyle(document.body).backgroundColor);
  };
  for (const elemento of visibles('body *')) {
    if (![...elemento.childNodes].some(nodo => nodo.nodeType === 3 && nodo.textContent.trim())) continue;
    if (elemento.closest('[disabled], option, .saltar, svg')) continue;
    const texto = luz(color(getComputedStyle(elemento).color));
    const fondo = luz(fondoDe(elemento));
    const contraste = (Math.max(texto, fondo) + 0.05) / (Math.min(texto, fondo) + 0.05);
    if (contraste < 4.5) problemas.push(`contraste ${contraste.toFixed(2)}: ${elemento.textContent.trim().slice(0, 30)}`);
  }
  return problemas;
}

enNavegadores('firma, accesibilidad y diseño adaptable', entorno => {
  test('la firma y el diseño se mantienen en todas las secciones, pantallas y temas', async () => {
    const pagina = await entorno.abrir();
    await cargarEjemplos(pagina);
    for (const tema of ['oscuro', 'claro']) {
      await ir(pagina, 'configuracion');
      await pagina.getByLabel('Tema', { exact: true }).selectOption(tema);
      for (const [width, height] of pantallas) {
        await pagina.setViewportSize({ width, height });
        for (const ruta of rutas) {
          await ir(pagina, ruta);
          const lugar = `${ruta} ${width}px ${tema}`;
          assert.deepEqual(await pagina.evaluate(inspeccionarFirma, version), [], lugar);
          assert.deepEqual(await pagina.evaluate(revisarAccesibilidad), [], lugar);
          assert.deepEqual(await pagina.evaluate(controlesTapadosPorLaFirma), [], lugar);
        }
      }
    }
    sinProblemas(pagina);
  });

  test('la inspección detecta alteraciones reales en el navegador', async () => {
    const pagina = await entorno.abrir();
    const alterar = async (cambio, esperado) => {
      await pagina.reload();
      await pagina.locator('#contenido[data-lista]').waitFor();
      await pagina.evaluate(cambio);
      assert.ok((await pagina.evaluate(inspeccionarFirma, version)).includes(esperado), esperado);
    };
    await alterar(() => { document.querySelector('.firma-texto').textContent = 'By Chiguin'; }, 'texto');
    await alterar(() => { document.querySelector('.firma-texto').textContent = 'by Chiguin '; }, 'texto');
    await alterar(() => { document.getElementById('firma-autor').remove(); }, 'ausente');
    await alterar(() => { document.getElementById('firma-autor').style.display = 'none'; }, 'oculta');
    await alterar(() => { document.getElementById('firma-autor').style.opacity = '0'; }, 'oculta');
    await alterar(() => { document.getElementById('firma-autor').style.right = '50%'; }, 'posicion');
    await alterar(() => { document.getElementById('firma-autor').style.zIndex = '-1'; }, 'tapada');
    await alterar(() => { document.getElementById('version').textContent = 'v0.0.1'; }, 'version');
  });

  test('el pie profesional mantiene el formato acordado', async () => {
    const pagina = await entorno.abrir();
    const lineas = (await pagina.locator('footer.pie').innerText()).split('\n').map(linea => linea.trim()).filter(Boolean).join(' ').replace(/\s+/g, ' ');
    assert.equal(lineas, `© ${new Date().getFullYear()} · PractPruebOral ¿Necesitas una aplicación? · contacto@chiguin.com · ⧉ · Ver portafolio ↗`);
    const enlace = pagina.locator('footer.pie').getByRole('link', { name: 'Ver portafolio' });
    assert.equal(await enlace.getAttribute('href'), 'https://chiguin.com');
    assert.equal(await enlace.getAttribute('target'), '_blank');
    assert.equal(await enlace.getAttribute('rel'), 'noopener noreferrer');
  });

  test('se puede usar con teclado y con el menú móvil; el pie enlaza y copia el correo', async () => {
    const pagina = await entorno.abrir('', { permissions: ['clipboard-read', 'clipboard-write'] });
    await pagina.keyboard.press('Tab');
    assert.equal(await pagina.evaluate(() => document.activeElement.id), 'saltar');
    await pagina.keyboard.press('Enter');
    assert.equal(await pagina.evaluate(() => document.activeElement.id), 'contenido');
    await pagina.getByRole('link', { name: 'Modo estudio' }).focus();
    await pagina.keyboard.press('Enter');
    await pagina.locator('#contenido[data-lista="estudio"]').waitFor();
    assert.equal(await pagina.evaluate(() => document.activeElement.tagName), 'H1');
    assert.equal(await pagina.getByRole('link', { name: 'Modo estudio' }).getAttribute('aria-current'), 'page');

    const pie = pagina.locator('footer.pie');
    assert.equal(await pie.getByRole('link', { name: 'contacto@chiguin.com' }).getAttribute('href'), 'mailto:contacto@chiguin.com');
    assert.equal(await pie.getByRole('link', { name: /Ver portafolio/ }).getAttribute('href'), 'https://chiguin.com');
    assert.equal(await pie.evaluate(elemento => getComputedStyle(elemento).textAlign), 'center');
    await pagina.getByRole('button', { name: 'Copiar correo electrónico' }).click();
    await pagina.getByText('✓ Correo copiado').waitFor();
    assert.equal(await pagina.evaluate(() => navigator.clipboard.readText()), 'contacto@chiguin.com');

    await pagina.setViewportSize({ width: 390, height: 844 });
    assert.equal(await pagina.getByRole('link', { name: 'Mi progreso' }).isVisible(), false);
    await pagina.getByRole('button', { name: '☰ Menú' }).click();
    await pagina.getByRole('link', { name: 'Mi progreso' }).click();
    await pagina.locator('#contenido[data-lista="progreso"]').waitFor();
    assert.equal(await pagina.getByRole('button', { name: '☰ Menú' }).getAttribute('aria-expanded'), 'false');
    sinProblemas(pagina);
  });
});
