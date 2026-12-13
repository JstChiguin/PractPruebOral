export const velocidades = Object.freeze([0.5, 0.75, 0.85, 1, 1.25]);
export const pausas = Object.freeze([300, 650, 1500, 3000]);

export const ajustesIniciales = Object.freeze({
  tema: 'auto',
  velocidad: 0.85,
  pausa: 650,
  vocesEnLinea: false,
  voces: Object.freeze({}),
  verPronunciacion: true,
  verTraduccion: true,
  tiempoRespuesta: 30,
  evaluacionActiva: '',
  guiaVista: false
});

export function normalizarAjustes(datos = {}) {
  const logico = nombre => (typeof datos[nombre] === 'boolean' ? datos[nombre] : ajustesIniciales[nombre]);
  const voces = datos.voces && typeof datos.voces === 'object' ? datos.voces : {};
  return {
    tema: ['auto', 'claro', 'oscuro'].includes(datos.tema) ? datos.tema : ajustesIniciales.tema,
    velocidad: velocidades.includes(datos.velocidad) ? datos.velocidad : ajustesIniciales.velocidad,
    pausa: pausas.includes(datos.pausa) ? datos.pausa : ajustesIniciales.pausa,
    vocesEnLinea: logico('vocesEnLinea'),
    voces: Object.fromEntries(Object.entries(voces).filter(([, nombre]) => typeof nombre === 'string')),
    guiaVista: logico('guiaVista'),
    verPronunciacion: logico('verPronunciacion'),
    verTraduccion: logico('verTraduccion'),
    tiempoRespuesta: Number.isInteger(datos.tiempoRespuesta) && datos.tiempoRespuesta >= 5 && datos.tiempoRespuesta <= 600 ? datos.tiempoRespuesta : ajustesIniciales.tiempoRespuesta,
    evaluacionActiva: typeof datos.evaluacionActiva === 'string' ? datos.evaluacionActiva : ''
  };
}
