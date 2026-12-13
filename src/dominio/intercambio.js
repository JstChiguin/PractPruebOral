import { limites, normalizarEvaluacion, limpiarTexto, sinAcentos } from './modelo.js';

export const formato = 'practprueboral';
export const versionFormato = 1;
export const tamanoMaximo = 5 * 1024 * 1024;
export const evaluacionesPorArchivo = 500;

export class ArchivoInvalido extends Error {}

const exigir = (condicion, mensaje) => {
  if (!condicion) throw new ArchivoInvalido(mensaje);
};
const esObjeto = valor => valor !== null && typeof valor === 'object' && !Array.isArray(valor);
const elegir = (origen, campos) => Object.fromEntries(campos.map(campo => [campo, origen[campo]]));

const camposEvaluacion = ['nombre', 'asignatura', 'descripcion', 'fecha', 'idioma'];
const camposPregunta = ['tema', 'etiqueta', 'enunciado', 'pronunciacion', 'traduccion', 'instruccion', 'traduccionInstruccion', 'activa'];
const camposRespuesta = ['texto', 'pronunciacion', 'traduccion'];

export function serializar(evaluaciones, tipo, ahora = new Date()) {
  return JSON.stringify({
    formato,
    version: versionFormato,
    tipo,
    exportado: ahora.toISOString(),
    evaluaciones: evaluaciones.map(evaluacion => ({
      ...elegir(evaluacion, camposEvaluacion),
      preguntas: evaluacion.preguntas.map(pregunta => ({
        ...elegir(pregunta, camposPregunta),
        respuestas: pregunta.respuestas.map(respuesta => elegir(respuesta, camposRespuesta))
      }))
    }))
  }, null, 2);
}

function comprobarTextos(origen, maximos, lugar) {
  for (const [campo, maximo] of Object.entries(maximos)) {
    const valor = origen[campo];
    if (valor === undefined) continue;
    exigir(typeof valor === 'string', `${lugar}: el campo «${campo}» debe ser texto.`);
    exigir(valor.length <= maximo, `${lugar}: el campo «${campo}» supera ${maximo} caracteres.`);
  }
}

function comprobarEvaluacion(evaluacion, numero) {
  const lugar = `Evaluación ${numero}`;
  exigir(esObjeto(evaluacion), `${lugar}: estructura no válida.`);
  comprobarTextos(evaluacion, { nombre: limites.nombre, asignatura: limites.asignatura, descripcion: limites.descripcion, fecha: 10, idioma: 20 }, lugar);
  exigir(limpiarTexto(evaluacion.nombre, limites.nombre), `${lugar}: falta el nombre.`);
  exigir(Array.isArray(evaluacion.preguntas), `${lugar}: falta la lista de preguntas.`);
  exigir(evaluacion.preguntas.length <= limites.preguntas, `${lugar}: supera ${limites.preguntas} preguntas.`);
  evaluacion.preguntas.forEach((pregunta, indice) => {
    const sitio = `${lugar}, pregunta ${indice + 1}`;
    exigir(esObjeto(pregunta), `${sitio}: estructura no válida.`);
    comprobarTextos(pregunta, { tema: limites.tema, etiqueta: limites.etiqueta, enunciado: limites.enunciado, pronunciacion: limites.enunciado, traduccion: limites.enunciado, instruccion: limites.instruccion, traduccionInstruccion: limites.instruccion }, sitio);
    const respuestas = pregunta.respuestas ?? [];
    exigir(Array.isArray(respuestas) && respuestas.length <= limites.respuestas, `${sitio}: lista de respuestas no válida.`);
    for (const respuesta of respuestas) {
      exigir(esObjeto(respuesta), `${sitio}: respuesta no válida.`);
      comprobarTextos(respuesta, { texto: limites.respuesta, pronunciacion: limites.respuesta, traduccion: limites.respuesta }, sitio);
    }
  });
}

export function interpretarJson(contenido) {
  let datos;
  try {
    datos = JSON.parse(contenido.replace(/^﻿/, ''));
  } catch {
    throw new ArchivoInvalido('El archivo no es un JSON válido.');
  }
  exigir(esObjeto(datos) && datos.formato === formato, 'El archivo no fue exportado por esta aplicación.');
  exigir(datos.version === versionFormato, 'La versión del archivo no es compatible.');
  exigir(Array.isArray(datos.evaluaciones) && datos.evaluaciones.length > 0, 'El archivo no contiene evaluaciones.');
  exigir(datos.evaluaciones.length <= evaluacionesPorArchivo, `El archivo supera ${evaluacionesPorArchivo} evaluaciones.`);
  datos.evaluaciones.forEach((evaluacion, indice) => comprobarEvaluacion(evaluacion, indice + 1));
  return datos.evaluaciones.map(evaluacion => normalizarEvaluacion(evaluacion, false));
}

export function leerCsv(contenido) {
  const texto = contenido.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  const cabecera = texto.split('\n', 1)[0];
  const separador = [';', '\t', ','].find(candidato => cabecera.includes(candidato)) ?? ',';
  const filas = [];
  let fila = [];
  let celda = '';
  let entreComillas = false;
  for (let indice = 0; indice < texto.length; indice += 1) {
    const caracter = texto[indice];
    if (entreComillas) {
      if (caracter === '"' && texto[indice + 1] === '"') {
        celda += '"';
        indice += 1;
      } else if (caracter === '"') entreComillas = false;
      else celda += caracter;
    } else if (caracter === '"' && celda === '') entreComillas = true;
    else if (caracter === separador) {
      fila.push(celda);
      celda = '';
    } else if (caracter === '\n') {
      filas.push([...fila, celda]);
      fila = [];
      celda = '';
    } else celda += caracter;
  }
  exigir(!entreComillas, 'El CSV tiene comillas sin cerrar.');
  if (celda !== '' || fila.length) filas.push([...fila, celda]);
  return filas.filter(columnas => columnas.some(valor => valor.trim()));
}

function agruparFilas(registros) {
  const preguntas = new Map();
  for (const registro of registros) {
    const clave = JSON.stringify([registro.tema, registro.enunciado]);
    if (!preguntas.has(clave)) preguntas.set(clave, { ...registro.pregunta, tema: registro.tema, enunciado: registro.enunciado, respuestas: [] });
    if (registro.respuesta.texto) preguntas.get(clave).respuestas.push(registro.respuesta);
  }
  return [...preguntas.values()];
}

export function interpretarCsv(contenido) {
  const [cabecera, ...filas] = leerCsv(contenido);
  const nombres = (cabecera ?? []).map(nombre => sinAcentos(nombre.trim()).replace(/\s+/g, '_'));
  exigir(nombres.includes('pregunta'), 'La primera fila del CSV debe incluir la columna «pregunta».');
  exigir(filas.length > 0, 'El CSV no contiene preguntas.');
  return agruparFilas(filas.map((columnas, indice) => {
    const valor = nombre => (columnas[nombres.indexOf(nombre)] ?? '').trim();
    exigir(valor('pregunta'), `Fila ${indice + 2}: falta la pregunta.`);
    return {
      tema: valor('tema'),
      enunciado: valor('pregunta'),
      pregunta: { instruccion: valor('instruccion'), pronunciacion: valor('pronunciacion_pregunta'), traduccion: valor('traduccion_pregunta') },
      respuesta: { texto: valor('respuesta'), pronunciacion: valor('pronunciacion'), traduccion: valor('traduccion') }
    };
  }));
}

export function interpretarTexto(contenido) {
  const preguntas = [];
  let tema = '';
  let actual = null;
  let destino = null;
  let campo = '';
  contenido.replace(/^﻿/, '').split(/\r?\n/).forEach((linea, indice) => {
    if (!linea.trim()) return;
    const marca = linea.match(/^\s*(TEMA|P|R|PR|TR|I):\s*(.*)$/i);
    if (!marca) {
      exigir(destino, `Línea ${indice + 1}: se esperaba TEMA:, P: o R:.`);
      destino[campo] += `\n${linea.trim()}`;
      return;
    }
    const [, tipo, valor] = marca;
    switch (tipo.toUpperCase()) {
      case 'TEMA':
        tema = valor.trim();
        destino = null;
        return;
      case 'P':
        actual = { tema, enunciado: valor, respuestas: [] };
        preguntas.push(actual);
        destino = actual;
        campo = 'enunciado';
        return;
      default:
        break;
    }
    exigir(actual, `Línea ${indice + 1}: falta una pregunta (P:) antes de «${tipo}».`);
    if (tipo.toUpperCase() === 'R') {
      destino = { texto: valor, pronunciacion: '', traduccion: '' };
      actual.respuestas.push(destino);
      campo = 'texto';
      return;
    }
    if (tipo.toUpperCase() === 'I') {
      destino = actual;
      campo = 'instruccion';
    } else {
      destino = actual.respuestas.at(-1) ?? actual;
      campo = tipo.toUpperCase() === 'PR' ? 'pronunciacion' : 'traduccion';
    }
    destino[campo] = valor;
  });
  exigir(preguntas.length > 0, 'No se encontraron preguntas. Cada una comienza con «P:».');
  return preguntas;
}

export function interpretarArchivo(nombreArchivo, contenido) {
  const extension = nombreArchivo.toLocaleLowerCase('es').split('.').pop();
  if (extension === 'json') return interpretarJson(contenido);
  exigir(extension === 'csv' || extension === 'txt', 'Usa un archivo .json, .csv o .txt.');
  const preguntas = extension === 'csv' ? interpretarCsv(contenido) : interpretarTexto(contenido);
  const nombre = limpiarTexto(nombreArchivo.replace(/\.[^.]+$/, ''), limites.nombre);
  const evaluacion = { nombre, idioma: 'es-ES', preguntas };
  comprobarEvaluacion(evaluacion, 1);
  return [normalizarEvaluacion(evaluacion, false)];
}

export function evitarNombresRepetidos(nuevas, nombresExistentes) {
  const usados = new Set(nombresExistentes);
  return nuevas.map(evaluacion => {
    let nombre = evaluacion.nombre;
    for (let numero = 1; usados.has(nombre); numero += 1) {
      const sufijo = numero === 1 ? ' (importada)' : ` (importada ${numero})`;
      nombre = `${evaluacion.nombre.slice(0, limites.nombre - sufijo.length)}${sufijo}`;
    }
    usados.add(nombre);
    return { ...evaluacion, nombre };
  });
}
