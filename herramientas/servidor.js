import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const raizProyecto = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };

export function leerCabeceras(raiz = raizProyecto) {
  const lineas = readFileSync(path.join(raiz, '_headers'), 'utf8').split(/\r?\n/).filter(linea => linea.startsWith('  '));
  return Object.fromEntries(lineas.map(linea => {
    const separador = linea.indexOf(':');
    return [linea.slice(0, separador).trim(), linea.slice(separador + 1).trim()];
  }));
}

function resolverRuta(raiz, direccion) {
  const solicitada = decodeURIComponent(new URL(direccion, 'http://localhost').pathname).slice(1) || 'index.html';
  const normalizada = path.posix.normalize(solicitada);
  const permitida = normalizada === 'index.html' || /^(src|estilos|recursos)\/[\w/.-]+$/.test(normalizada);
  return permitida && !normalizada.includes('..') ? path.join(raiz, normalizada) : null;
}

export function crearServidor(raiz = raizProyecto) {
  const cabeceras = leerCabeceras(raiz);
  return createServer(async (solicitud, respuesta) => {
    try {
      const archivo = resolverRuta(raiz, solicitud.url);
      if (!archivo) throw new Error('no permitido');
      const contenido = await readFile(archivo);
      respuesta.writeHead(200, { ...cabeceras, 'Content-Type': tipos[path.extname(archivo)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
      respuesta.end(contenido);
    } catch {
      const pagina = await readFile(path.join(raiz, '404.html'));
      respuesta.writeHead(404, { ...cabeceras, 'Content-Type': tipos['.html'], 'Cache-Control': 'no-store' });
      respuesta.end(pagina);
    }
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const puerto = Number(process.env.PUERTO) || 4173;
  crearServidor().listen(puerto, '127.0.0.1', () => console.log(`Aplicación disponible en http://localhost:${puerto}`));
}
