import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');

function modulosAlcanzables(entrada, vistos = new Set()) {
  if (vistos.has(entrada)) return vistos;
  vistos.add(entrada);
  for (const [, destino] of readFileSync(path.join(raiz, entrada), 'utf8').matchAll(/from '(\.[^']+)'/g)) {
    modulosAlcanzables(path.posix.join(path.posix.dirname(entrada), destino), vistos);
  }
  return vistos;
}

test('dist contiene solo los archivos que la aplicación carga', () => {
  const destino = mkdtempSync(path.join(tmpdir(), 'practprueboral-dist-'));
  try {
    execFileSync(process.execPath, [path.join(raiz, 'herramientas/construir.js'), destino]);
    const construidos = readdirSync(destino, { recursive: true, withFileTypes: true })
      .filter(entrada => entrada.isFile())
      .map(entrada => path.relative(destino, path.join(entrada.parentPath, entrada.name)).replaceAll('\\', '/'))
      .sort();
    const html = ['index.html', '404.html'].map(nombre => readFileSync(path.join(raiz, nombre), 'utf8')).join('\n');
    const enlazados = [...html.matchAll(/(?:href|src)="\/?((?:src|estilos|recursos)\/[^"]+)"/g)].map(([, ruta]) => ruta);
    const esperados = new Set(['index.html', '404.html', '_headers', ...enlazados, ...modulosAlcanzables('src/principal.js'), ...modulosAlcanzables('src/pagina404.js')]);
    assert.deepEqual(construidos, [...esperados].sort());
  } finally {
    rmSync(destino, { recursive: true, force: true });
  }
});
