import { cp, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const destino = path.resolve(process.argv[2] ?? path.join(raiz, 'dist'));

await rm(destino, { recursive: true, force: true });
await mkdir(destino, { recursive: true });
for (const elemento of ['index.html', '404.html', '_headers', 'src', 'estilos', 'recursos']) {
  await cp(path.join(raiz, elemento), path.join(destino, elemento), { recursive: true });
}
console.log(`Sitio construido en ${destino}`);
