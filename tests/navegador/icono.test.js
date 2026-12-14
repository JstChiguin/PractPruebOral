import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { crearServidor } from '../../herramientas/servidor.js';
import { enNavegadores, esperarVista, ir, omitirGuia, sinProblemas, soloLocal } from './apoyo.js';

const constructor = fileURLToPath(new URL('../../herramientas/construir.js', import.meta.url));
const ruta = 'recursos/icono.svg';

async function comprobarImagen(pagina, selector) {
  const imagen = pagina.locator(selector);
  await imagen.waitFor();
  assert.equal(await imagen.getAttribute('src'), ruta, selector);
  assert.equal(await imagen.evaluate(async elemento => { await elemento.decode(); return elemento.naturalWidth > 0; }), true, selector);
}

enNavegadores('icono', entorno => {
  test('el mismo icono aparece en encabezado, bienvenida, inicio y Acerca de', async () => {
    for (const colorScheme of ['dark', 'light']) {
      const pagina = await entorno.abrir('', { primeraVisita: true, colorScheme });
      await comprobarImagen(pagina, '.marca img');
      await comprobarImagen(pagina, '.guia-tarjeta img');
      await omitirGuia(pagina);
      await comprobarImagen(pagina, 'main img.icono-app');
      await ir(pagina, 'acerca');
      await comprobarImagen(pagina, 'main img.icono-app');
      sinProblemas(pagina);
    }
  });

  test('el favicon de dist se sirve como SVG y la política de seguridad lo admite', { skip: soloLocal }, async () => {
    const destino = mkdtempSync(path.join(tmpdir(), 'practprueboral-icono-'));
    execFileSync(process.execPath, [constructor, destino]);
    const servidor = crearServidor(destino);
    try {
      await new Promise(listo => servidor.listen(0, '127.0.0.1', listo));
      const origen = `http://localhost:${servidor.address().port}`;
      const pagina = await entorno.abrir();
      await pagina.goto(`${origen}/`);
      await esperarVista(pagina);
      const enlace = pagina.locator('link[rel="icon"]');
      assert.equal(await enlace.getAttribute('type'), 'image/svg+xml');
      assert.equal(await enlace.getAttribute('href'), ruta);
      const respuesta = await pagina.request.get(`${origen}/${ruta}`);
      assert.equal(respuesta.status(), 200);
      assert.equal(respuesta.headers()['content-type'], 'image/svg+xml');
      assert.match(respuesta.headers()['content-security-policy'], /img-src 'self'/);
      await comprobarImagen(pagina, '.marca img');
      sinProblemas(pagina);
    } finally {
      servidor.closeAllConnections();
      servidor.close();
      rmSync(destino, { recursive: true, force: true });
    }
  });
});
