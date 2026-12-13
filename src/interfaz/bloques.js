import { crear } from './dom.js';

export function textoEnIdioma(texto, idioma, clase = 'texto-principal') {
  return crear('p', { clase, lang: idioma, texto });
}

export function apoyos(dato, idioma, { verPronunciacion, verTraduccion }) {
  return [
    verPronunciacion && dato.pronunciacion ? crear('p', { clase: 'pronunciacion', 'data-pronunciacion': '', texto: `Pronunciación: ${dato.pronunciacion}` }) : null,
    verTraduccion && dato.traduccion ? crear('p', { clase: 'suave preformateado', 'data-traduccion': '', texto: `Traducción: ${dato.traduccion}` }) : null
  ];
}

export function respuestasModelo(pregunta, idioma, ajustes) {
  const conTexto = pregunta.respuestas.filter(respuesta => respuesta.texto);
  if (!conTexto.length) return [crear('p', { clase: 'suave', texto: 'Esta pregunta no tiene respuesta modelo.' })];
  return conTexto.map((respuesta, indice) => crear('div', { clase: 'tarjeta', 'data-modelo': '' },
    crear('p', { clase: 'etiqueta', texto: conTexto.length > 1 ? `Respuesta · parte ${indice + 1}` : 'Respuesta' }),
    textoEnIdioma(respuesta.texto, idioma),
    apoyos(respuesta, idioma, ajustes)));
}
