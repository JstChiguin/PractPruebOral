import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { configuracion } from '../../src/configuracion.js';
import { verificarFirma } from '../verificadores/firma.js';

const leer = ruta => readFileSync(new URL(`../../${ruta}`, import.meta.url), 'utf8');
const actual = {
  html: leer('index.html'),
  estilos: readdirSync(new URL('../../estilos', import.meta.url)).map(nombre => leer(`estilos/${nombre}`)).join('\n'),
  codigo: leer('src/interfaz/marco.js'),
  versionConfigurada: configuracion.version,
  versionPaquete: JSON.parse(leer('package.json')).version
};

test('la firma actual es íntegra, visible, fija abajo a la derecha y con la versión real', () => {
  assert.deepEqual(verificarFirma(actual), []);
});

const alteraciones = [
  ['mayúsculas', 'texto', { html: actual.html.replace('by Chiguin', 'By Chiguin') }],
  ['espacios', 'texto', { html: actual.html.replace('by Chiguin', 'by  Chiguin') }],
  ['eliminación', 'texto', { html: actual.html.replace(/<div id="firma-autor".*<\/div>/, '') }],
  ['atributo hidden', 'contenedor', { html: actual.html.replace('id="firma-autor"', 'id="firma-autor" hidden') }],
  ['estilo en línea', 'contenedor', { html: actual.html.replace('id="firma-autor"', 'id="firma-autor" style="display:none"') }],
  ['ocultamiento del texto interior', 'oculta', { estilos: `${actual.estilos}\n.firma-texto { display: none; }` }],
  ['ocultamiento en móviles', 'oculta', { estilos: `${actual.estilos}\n@media (max-width: 500px) { .watermark { visibility: hidden; } }` }],
  ['cambio de posición', 'desplazada', { estilos: `${actual.estilos}\n#firma-autor { left: 0; }` }],
  ['sin posición fija', 'posicion', { estilos: actual.estilos.replace('.watermark { position: fixed;', '.watermark {') }],
  ['versión sin centrar', 'centrado', { estilos: actual.estilos.replace('flex-direction: column; align-items: center; color', 'flex-direction: column; align-items: flex-end; color') }],
  ['versión distinta', 'version-distinta', { versionConfigurada: '0.0.1' }]
];

for (const [nombre, problema, cambio] of alteraciones) {
  test(`la protección detecta: ${nombre}`, () => {
    assert.ok(verificarFirma({ ...actual, ...cambio }).includes(problema));
  });
}

test('la versión coincide en configuración, paquete, bloqueo de dependencias y README', () => {
  const bloqueo = JSON.parse(leer('package-lock.json'));
  assert.deepEqual([bloqueo.version, bloqueo.packages[''].version, configuracion.version], Array(3).fill(actual.versionPaquete));
  assert.ok(leer('README.md').includes(`Versión vigente: **v${actual.versionPaquete}**`));
});

test('la guía y la ayuda quedan siempre por debajo de la firma', () => {
  const niveles = [...leer('estilos/guia.css').matchAll(/z-index:\s*(\d+)/g)].map(([, nivel]) => Number(nivel));
  const firma = Number(leer('estilos/base.css').match(/\.watermark \{[^}]*z-index: (\d+)/)[1]);
  assert.ok(niveles.length > 0 && niveles.every(nivel => nivel < firma));
});

test('la página 404 conserva la firma y el pie idénticos a la página principal', () => {
  const pagina = leer('404.html');
  assert.deepEqual(verificarFirma({ ...actual, html: pagina }), []);
  for (const bloque of [/<footer class="pie">[\s\S]*?<\/footer>/, /<div id="firma-autor".*<\/div>/]) {
    assert.equal(pagina.match(bloque)?.[0], actual.html.match(bloque)[0]);
  }
});

test('el pie profesional enlaza el contacto y el portafolio y es independiente de la firma', () => {
  const pie = actual.html.match(/<footer class="pie">[\s\S]*?<\/footer>/)[0];
  assert.match(pie, /href="mailto:contacto@chiguin\.com"/);
  assert.match(pie, /href="https:\/\/chiguin\.com" target="_blank" rel="noopener noreferrer"/);
  assert.doesNotMatch(pie, /by Chiguin|firma-|watermark/);
});
