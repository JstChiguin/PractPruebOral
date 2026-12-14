import { test } from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { enNavegadores, esperarVista, ir, cargarEjemplos, elegirEvaluacion, sinProblemas, soloLocal } from './apoyo.js';

const carga = '"><img src=x onerror="window.__atacado=1"><script>window.__atacado=1</script>';

const estado = (origen, ruta) => new Promise((resolver, rechazar) => {
  const destino = new URL(origen);
  request({ host: '127.0.0.1', port: destino.port, path: ruta }, respuesta => { respuesta.resume(); resolver(respuesta.statusCode); }).on('error', rechazar).end();
});

async function sembrarDatosAjenos(pagina) {
  await pagina.evaluate(() => new Promise((resolver, rechazar) => {
    window.localStorage.setItem('otro-proyecto', 'intacto');
    const solicitud = window.indexedDB.open('OtroProyecto-datos', 1);
    solicitud.onupgradeneeded = () => solicitud.result.createObjectStore('evaluaciones', { keyPath: 'id' });
    solicitud.onsuccess = () => {
      const transaccion = solicitud.result.transaction('evaluaciones', 'readwrite');
      transaccion.objectStore('evaluaciones').put({ id: 1, valor: 'intacto' });
      transaccion.oncomplete = () => { solicitud.result.close(); resolver(); };
    };
    solicitud.onerror = () => rechazar(solicitud.error);
  }));
}

const leerDatosAjenos = pagina => pagina.evaluate(() => new Promise(resolver => {
  const solicitud = window.indexedDB.open('OtroProyecto-datos');
  solicitud.onsuccess = () => {
    solicitud.result.transaction('evaluaciones').objectStore('evaluaciones').get(1).onsuccess = evento => {
      solicitud.result.close();
      resolver([window.localStorage.getItem('otro-proyecto'), evento.target.result?.valor]);
    };
  };
}));

enNavegadores('seguridad y privacidad', entorno => {
  test('el contenido malicioso se muestra como texto en todos los modos y no se ejecuta', async () => {
    const pagina = await entorno.abrir('#/evaluaciones');
    const archivo = JSON.stringify({ formato: 'practprueboral', version: 1, evaluaciones: [{ nombre: carga.slice(0, 100), asignatura: '<b>x</b>', idioma: 'es-ES', preguntas: [{ tema: '<i>t</i>', enunciado: carga, pronunciacion: carga, traduccion: carga, respuestas: [{ texto: carga }] }] }] });
    await pagina.locator('input[data-importar]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(archivo) });
    await pagina.getByRole('dialog').getByRole('button', { name: 'Importar' }).click();
    await pagina.locator('article[data-evaluacion]').waitFor();
    for (const ruta of ['inicio', 'evaluaciones', 'estudio', 'examen', 'memorizacion', 'simulacion', 'progreso', 'configuracion']) {
      await ir(pagina, ruta);
      assert.equal(await pagina.locator('main img:not([src="recursos/icono.svg"]), main script, main b, main i').count(), 0, ruta);
    }
    await ir(pagina, 'estudio');
    assert.ok((await pagina.locator('[data-estudio]').textContent()).includes(carga));
    assert.equal(await pagina.evaluate(() => window.__atacado), undefined);
    sinProblemas(pagina);
  });

  test('no hace peticiones a terceros ni escribe fuera de su base de datos', async () => {
    const pagina = await entorno.abrir();
    await cargarEjemplos(pagina);
    await elegirEvaluacion(pagina, 'estudio', 'Ejemplo · El ciclo del agua');
    assert.deepEqual(pagina.peticiones.filter(direccion => !direccion.startsWith(entorno.origen) && !direccion.startsWith('data:')), []);
    const rastro = await pagina.evaluate(async () => ({
      local: window.localStorage.length,
      sesion: window.sessionStorage.length,
      cookies: document.cookie,
      bases: (await window.indexedDB.databases()).map(base => base.name)
    }));
    assert.deepEqual(rastro, { local: 0, sesion: 0, cookies: '', bases: ['PractPruebOral-datos'] });
    sinProblemas(pagina);
  });

  test('eliminar todos los datos exige confirmación y respeta los de otros proyectos del mismo origen', async () => {
    const pagina = await entorno.abrir();
    await cargarEjemplos(pagina);
    await sembrarDatosAjenos(pagina);
    const otraPestana = await pagina.context().newPage();
    await otraPestana.goto(`${entorno.origen}/#/evaluaciones`);
    await esperarVista(otraPestana);
    await ir(pagina, 'configuracion');
    await pagina.getByRole('button', { name: 'Eliminar todos los datos' }).click();
    const aceptar = pagina.getByRole('dialog').getByRole('button', { name: 'Eliminar todo' });
    assert.equal(await aceptar.isDisabled(), true);
    await pagina.getByRole('dialog').getByRole('textbox').fill('eliminar');
    assert.equal(await aceptar.isDisabled(), true);
    await pagina.getByRole('dialog').getByRole('textbox').fill('ELIMINAR');
    await aceptar.click();
    await esperarVista(pagina, 'inicio');
    await pagina.getByText('Empieza creando tu primera evaluación').waitFor();
    await otraPestana.getByText('No hay evaluaciones guardadas.').waitFor();
    assert.deepEqual(await leerDatosAjenos(pagina), ['intacto', 'intacto']);
  });

  test('un guardado desde una pestaña desactualizada no pisa los cambios', async () => {
    const pagina = await entorno.abrir('#/evaluaciones');
    await pagina.getByRole('button', { name: 'Crear desde cero' }).click();
    await esperarVista(pagina, 'editar');
    const otra = await pagina.context().newPage();
    await otra.goto(pagina.url());
    await esperarVista(otra, 'editar');
    await pagina.getByLabel('Nombre', { exact: true }).fill('Cambio vigente');
    await pagina.getByText('Guardado', { exact: true }).waitFor();
    await otra.getByLabel('Nombre', { exact: true }).fill('Cambio antiguo');
    await otra.getByText('No se guardó').first().waitFor();
    await pagina.reload();
    await esperarVista(pagina, 'editar');
    assert.equal(await pagina.getByLabel('Nombre', { exact: true }).inputValue(), 'Cambio vigente');
  });

  test('entrega cabeceras de seguridad y rechaza ser incrustada', async () => {
    const pagina = await entorno.abrir();
    const respuesta = await pagina.request.get(`${entorno.origen}/`);
    assert.match(respuesta.headers()['content-security-policy'], /frame-ancestors 'none'/);
    assert.equal(respuesta.headers()['x-content-type-options'], 'nosniff');
    assert.match(respuesta.headers()['permissions-policy'], /microphone=\(self\), camera=\(\)/);
  });

  test('el servidor local limita los archivos que entrega', { skip: soloLocal }, async () => {
    for (const ruta of ['/package.json', '/.git/config', '/src/../package.json', '/src/%2e%2e/package.json', '/src/..%2f..%2fpackage.json', '/tests/navegador/apoyo.js', '/%']) {
      assert.equal(await estado(entorno.origen, ruta), 404, ruta);
    }
  });
});
