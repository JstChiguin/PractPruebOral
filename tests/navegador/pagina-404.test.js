import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { enNavegadores, esperarVista } from './apoyo.js';

const version = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')).version;

enNavegadores('página 404', entorno => {
  test('una ruta inexistente responde 404 con la firma, el pie y el regreso al inicio', async () => {
    for (const [colorScheme, width] of [['dark', 1280], ['light', 320]]) {
      const pagina = await entorno.abrir('', { colorScheme, viewport: { width, height: 700 } });
      const errores = [];
      pagina.on('pageerror', error => errores.push(error.message));
      for (const ruta of ['no-existe', 'carpeta/otra/no-existe.html', 'package.json']) {
        const respuesta = await pagina.goto(`${entorno.origen}/${ruta}`);
        assert.equal(respuesta.status(), 404, ruta);
        assert.match(respuesta.headers()['content-security-policy'], /frame-ancestors 'none'/);
        await pagina.getByRole('heading', { name: 'Página no encontrada' }).waitFor();
        await pagina.locator('#version').filter({ hasText: `v${version}` }).waitFor();
        assert.equal(await pagina.locator('.firma-texto').textContent(), 'by Chiguin');
        assert.equal(await pagina.locator('#firma-autor').evaluate(firma => getComputedStyle(firma).position), 'fixed');
        assert.equal(await pagina.locator('.marca img').evaluate(async imagen => { await imagen.decode(); return imagen.naturalWidth > 0; }), true);
        assert.equal(await pagina.locator('.pie a[href="mailto:contacto@chiguin.com"]').count(), 1);
        assert.equal(await pagina.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true);
      }
      await pagina.getByRole('link', { name: 'Ir al inicio' }).click();
      await esperarVista(pagina, 'inicio');
      assert.deepEqual(errores, []);
    }
  });

  test('las rutas internas con # siguen respondiendo desde la página principal', async () => {
    const pagina = await entorno.abrir();
    for (const ruta of ['estudio', 'ayuda', 'acerca']) {
      const respuesta = await pagina.request.get(`${entorno.origen}/#/${ruta}`);
      assert.equal(respuesta.status(), 200);
      await pagina.goto(`${entorno.origen}/#/${ruta}`);
      await esperarVista(pagina, ruta);
    }
  });
});
