const normalizar = idioma => idioma.replace('_', '-').toLowerCase();

export function vocesDelIdioma(voces, idioma) {
  const buscado = normalizar(idioma);
  const prefijo = buscado.split('-')[0];
  const exactas = voces.filter(voz => normalizar(voz.lang) === buscado);
  const afines = voces.filter(voz => normalizar(voz.lang).split('-')[0] === prefijo && !exactas.includes(voz));
  return [...exactas, ...afines];
}

export function elegirVoz(voces, idioma, { preferida = '', permitirEnLinea = false } = {}) {
  if (!voces.length) return { voz: null, estado: permitirEnLinea ? 'desconocida' : 'sin-lista' };
  const candidatas = vocesDelIdioma(voces, idioma);
  if (!candidatas.length) return { voz: null, estado: 'sin-voz' };
  const permitidas = candidatas.filter(voz => voz.localService || permitirEnLinea);
  const voz = permitidas.find(candidata => candidata.name === preferida) ?? permitidas.find(candidata => candidata.localService) ?? permitidas[0];
  if (!voz) return { voz: null, estado: 'bloqueada' };
  return { voz, estado: voz.localService ? 'local' : 'en-linea' };
}

export function crearCatalogoVoces(sintetizador) {
  let voces = sintetizador?.getVoices() ?? [];
  const oyentes = new Set();
  sintetizador?.addEventListener?.('voiceschanged', () => {
    voces = sintetizador.getVoices();
    for (const oyente of oyentes) oyente();
  });
  return {
    listar: () => (voces.length ? voces : (voces = sintetizador?.getVoices() ?? [])),
    alCambiar(oyente) {
      oyentes.add(oyente);
      return () => oyentes.delete(oyente);
    }
  };
}
