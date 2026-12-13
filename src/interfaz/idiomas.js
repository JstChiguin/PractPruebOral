import { idiomas } from '../dominio/modelo.js';

const nombres = new Intl.DisplayNames(['es'], { type: 'language' });

export function nombreIdioma(codigo) {
  try {
    return nombres.of(codigo);
  } catch {
    return codigo;
  }
}

export function opcionesIdioma(voces, actual) {
  const conocidos = new Set(idiomas.map(([codigo]) => codigo.toLowerCase()));
  const extra = [...voces.map(voz => voz.lang.replace('_', '-')), actual]
    .filter(codigo => codigo && !conocidos.has(codigo.toLowerCase()));
  return [...idiomas, ...[...new Set(extra)].sort().map(codigo => [codigo, `${nombreIdioma(codigo)} (${codigo})`])];
}
