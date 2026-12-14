import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const direccion = process.argv[2] ?? '';
if (!direccion.startsWith('https://')) {
  console.error('Uso: npm run test:desplegado -- https://direccion-del-sitio');
  process.exit(1);
}
const resultado = spawnSync(process.execPath, ['--test', '--test-concurrency=1', 'tests/navegador/*.test.js'], {
  cwd: path.join(path.dirname(fileURLToPath(import.meta.url)), '..'),
  env: { ...process.env, ORIGEN_PRUEBAS: direccion },
  stdio: 'inherit'
});
process.exit(resultado.status ?? 1);
