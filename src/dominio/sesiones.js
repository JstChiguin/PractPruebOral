export function barajar(lista, azar = Math.random) {
  const copia = [...lista];
  for (let indice = copia.length - 1; indice > 0; indice -= 1) {
    const otro = Math.floor(azar() * (indice + 1));
    [copia[indice], copia[otro]] = [copia[otro], copia[indice]];
  }
  return copia;
}

export const ordenar = (lista, aleatorio, azar) => (aleatorio ? barajar(lista, azar) : [...lista]);

export function crearCronometro(ahora = Date.now) {
  let acumulado = 0;
  let desde = ahora();
  return {
    pausar() {
      if (desde === null) return;
      acumulado += ahora() - desde;
      desde = null;
    },
    continuar() {
      if (desde === null) desde = ahora();
    },
    segundos: () => Math.round((acumulado + (desde === null ? 0 : ahora() - desde)) / 1000)
  };
}

export function resumirResultados(preguntas, resultados) {
  const grupos = { correcta: [], parcial: [], incorrecta: [], sinCalificar: [] };
  for (const pregunta of preguntas) grupos[resultados.get(pregunta.id) ?? 'sinCalificar'].push(pregunta);
  return grupos;
}
