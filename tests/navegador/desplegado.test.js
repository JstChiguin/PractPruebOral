import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { leerCabeceras } from '../../herramientas/servidor.js';
import { enNavegadores, cargarEjemplos, sinProblemas, soloDesplegado } from './apoyo.js';

const constructor = fileURLToPath(new URL('../../herramientas/construir.js', import.meta.url));

enNavegadores('sitio desplegado', entorno => {
  test('publica exactamente los archivos construidos desde este código', { skip: soloDesplegado }, async () => {
    const pagina = await entorno.abrir();
    const destino = mkdtempSync(path.join(tmpdir(), 'practprueboral-paridad-'));
    try {
      execFileSync(process.execPath, [constructor, destino]);
      const archivos = readdirSync(destino, { recursive: true, withFileTypes: true })
        .filter(entrada => entrada.isFile() && !['_headers', '404.html'].includes(entrada.name))
        .map(entrada => path.relative(destino, path.join(entrada.parentPath, entrada.name)).replaceAll('\\', '/'));
      for (const archivo of archivos) {
        const respuesta = await pagina.request.get(`${entorno.origen}/${archivo === 'index.html' ? '' : archivo}`);
        assert.equal(respuesta.status(), 200, archivo);
        assert.ok((await respuesta.body()).equals(readFileSync(path.join(destino, archivo))), `difiere ${archivo}`);
      }
    } finally {
      rmSync(destino, { recursive: true, force: true });
    }
  });

  test('aplica las cabeceras, fuerza HTTPS y no expone archivos del repositorio', { skip: soloDesplegado }, async () => {
    const pagina = await entorno.abrir();
    for (const ruta of ['', 'src/principal.js', 'estilos/base.css', 'recursos/icono.svg', 'no-existe']) {
      const recibidas = (await pagina.request.get(`${entorno.origen}/${ruta}`)).headers();
      for (const [nombre, valor] of Object.entries(leerCabeceras()).filter(([nombre]) => nombre !== 'Cache-Control')) {
        assert.equal(recibidas[nombre.toLowerCase()], valor, `${nombre} en /${ruta}`);
      }
      assert.equal(recibidas['set-cookie'], undefined);
    }
    const inseguro = await pagina.request.get(`${entorno.origen.replace('https:', 'http:')}/`, { maxRedirects: 0 });
    assert.equal(inseguro.status(), 301);
    assert.match(inseguro.headers().location, /^https:/);
    for (const ruta of ['_headers', 'README.md', '.git/config', 'tests/navegador/apoyo.js', 'herramientas/servidor.js']) {
      assert.equal((await pagina.request.get(`${entorno.origen}/${ruta}`)).status(), 404, ruta);
    }
  });

  test('no contacta con terceros, no usa cookies y no puede incrustarse', { skip: soloDesplegado }, async () => {
    const pagina = await entorno.abrir();
    await cargarEjemplos(pagina);
    assert.deepEqual([...new Set(pagina.peticiones.map(direccion => new URL(direccion).origin))], [entorno.origen]);
    assert.deepEqual(await pagina.context().cookies(), []);
    sinProblemas(pagina);

    const marco = createServer((solicitud, respuesta) => {
      respuesta.writeHead(200, { 'Content-Type': 'text/html' });
      respuesta.end(`<iframe src="${entorno.origen}/"></iframe>`);
    });
    try {
      await new Promise(listo => marco.listen(0, '127.0.0.1', listo));
      const contenedora = await pagina.context().newPage();
      await contenedora.goto(`http://localhost:${marco.address().port}/`);
      await contenedora.waitForTimeout(2000);
      assert.equal(await contenedora.frameLocator('iframe').locator('#firma-autor').count(), 0);
    } finally {
      marco.closeAllConnections();
      marco.close();
    }
  });
});
