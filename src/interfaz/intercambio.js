import { crear, boton } from './dom.js';
import { avisar, confirmar } from './componentes.js';
import { serializar, interpretarArchivo, evitarNombresRepetidos, tamanoMaximo, ArchivoInvalido } from '../dominio/intercambio.js';
import { sinAcentos } from '../dominio/modelo.js';

function descargar(nombre, contenido) {
  const direccion = URL.createObjectURL(new Blob([contenido], { type: 'application/json' }));
  const enlace = crear('a', { href: direccion, download: nombre });
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
  window.setTimeout(() => URL.revokeObjectURL(direccion), 1000);
}

const nombreSeguro = texto => sinAcentos(texto).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'evaluacion';

export function exportarUna(evaluacion) {
  descargar(`${nombreSeguro(evaluacion.nombre)}.json`, serializar([evaluacion], 'evaluacion'));
  avisar('Archivo exportado. No incluye progreso ni grabaciones.');
}

export async function exportarRespaldo(repositorio) {
  const evaluaciones = await repositorio.listarEvaluaciones();
  if (!evaluaciones.length) return avisar('No hay evaluaciones para respaldar.');
  descargar(`respaldo-evaluaciones-${new Date().toISOString().slice(0, 10)}.json`, serializar(evaluaciones, 'respaldo'));
  return avisar('Respaldo exportado. No incluye progreso ni grabaciones.');
}

async function importar(archivo, repositorio) {
  if (archivo.size > tamanoMaximo) throw new ArchivoInvalido('El archivo supera el máximo de 5 MB.');
  const nuevas = interpretarArchivo(archivo.name, await archivo.text());
  const preguntas = nuevas.reduce((total, evaluacion) => total + evaluacion.preguntas.length, 0);
  const aceptado = await confirmar({
    titulo: 'Importar evaluaciones',
    mensaje: `Se agregarán ${nuevas.length} evaluación(es) con ${preguntas} pregunta(s). Nada de lo existente se reemplazará.`,
    aceptar: 'Importar'
  });
  if (!aceptado) return false;
  const existentes = await repositorio.listarEvaluaciones();
  for (const evaluacion of evitarNombresRepetidos(nuevas, existentes.map(actual => actual.nombre))) await repositorio.guardarEvaluacion(evaluacion);
  return true;
}

export function accionesIntercambio({ repositorio }, alImportar) {
  const entrada = crear('input', { type: 'file', accept: '.json,.csv,.txt', hidden: true, 'data-importar': '' });
  entrada.addEventListener('change', async () => {
    const [archivo] = entrada.files;
    entrada.value = '';
    if (!archivo) return;
    try {
      if (await importar(archivo, repositorio)) {
        await alImportar();
        avisar('Importación completada.');
      }
    } catch (error) {
      await confirmar({ titulo: 'No se pudo importar', mensaje: error instanceof ArchivoInvalido ? error.message : 'No se pudo leer o guardar el archivo.', aceptar: 'Entendido' });
    }
  });
  return [
    boton('Importar archivo', () => entrada.click(), { 'data-guia': 'intercambio' }),
    boton('Exportar respaldo', () => exportarRespaldo(repositorio)),
    entrada,
    crear('details', {},
      crear('summary', { texto: '¿Cómo preparar un CSV o un texto?' }),
      crear('p', { clase: 'suave preformateado', texto: 'CSV: primera fila «tema;pregunta;respuesta;pronunciacion;traduccion». Repite la pregunta en varias filas para darle varias respuestas.\n\nTexto (.txt):\nTEMA: Unidad 1\nP: ¿Qué es la evaporación?\nR: El paso de líquido a gas.\nPR: (pronunciación, opcional)\nTR: (traducción, opcional)' }))
  ];
}
