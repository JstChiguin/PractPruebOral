import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { leerCabeceras } from '../../herramientas/servidor.js';

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
const archivos = carpeta => readdirSync(path.join(raiz, carpeta), { recursive: true, withFileTypes: true })
  .filter(entrada => entrada.isFile())
  .map(entrada => path.join(entrada.parentPath, entrada.name));
const leer = archivo => readFileSync(archivo, 'utf8');
const fuentes = [path.join(raiz, 'index.html'), ...archivos('src'), ...archivos('estilos'), ...archivos('herramientas')];

test('el código propio no contiene comentarios', () => {
  for (const archivo of fuentes) assert.doesNotMatch(leer(archivo), /<!--|^\s*\/\*|^\s*\/\/|[;{}]\s+\/\/\s/m, archivo);
});

test('la aplicación no usa sumideros de HTML, evaluación dinámica, red ni almacenamiento compartido', () => {
  const prohibidos = /innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function|localStorage|sessionStorage|document\.cookie|\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|caches\./;
  for (const archivo of archivos('src')) assert.doesNotMatch(leer(archivo), prohibidos, archivo);
});

test('la CSP del documento y de las cabeceras coinciden y son restrictivas', () => {
  const meta = leer(path.join(raiz, 'index.html')).match(/Content-Security-Policy" content="([^"]+)"/)[1];
  const cabecera = leerCabeceras()['Content-Security-Policy'];
  assert.equal(cabecera.replace("frame-ancestors 'none'; ", ''), meta);
  assert.match(meta, /default-src 'none'/);
  assert.match(meta, /connect-src 'none'/);
  assert.doesNotMatch(meta, /unsafe-|https?:|\*/);
});

test('index.html no carga recursos externos, analítica ni código en línea', () => {
  const html = leer(path.join(raiz, 'index.html'));
  assert.doesNotMatch(html, /<(script|link)[^>]+(src|href)="https?:/);
  assert.doesNotMatch(html, /\son[a-z]+=|<style|<script(?![^>]*src=)|cloudflareinsights|analytics/);
});
