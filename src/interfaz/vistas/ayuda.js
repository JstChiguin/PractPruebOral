import { crear, boton } from '../dom.js';
import { enlaceBoton } from '../componentes.js';

export const temasAyuda = Object.freeze([
  ['primeros-pasos', 'Primeros pasos', ['Crea una evaluación o agrega los ejemplos ficticios.', 'Escribe preguntas y respuestas.', 'Estudia, ponte a prueba y revisa tu progreso.'], ['Ir a Mis evaluaciones', '#/evaluaciones']],
  ['evaluaciones', 'Crear y organizar evaluaciones', ['«Nueva evaluación» crea una vacía. Puedes editar, duplicar y eliminar cada una.', 'Busca por nombre, asignatura o descripción y filtra por asignatura.', 'Eliminar pide confirmación y borra también su progreso, historial y grabaciones.'], ['Ir a Mis evaluaciones', '#/evaluaciones']],
  ['preguntas', 'Configurar preguntas y respuestas', ['En el editor, «+ Agregar pregunta» añade una. Abre su título para completarla.', 'Cada pregunta admite varias respuestas o ninguna, pronunciación, traducción, instrucciones y tema.', 'Las preguntas desactivadas no aparecen en los modos de práctica.', 'El idioma de reproducción se elige por evaluación.'], null],
  ['estudio', 'Modo estudio y audio', ['Escucha cada frase o la secuencia completa. Puedes pausar, reanudar y detener.', 'Con el bucle activado, «Escuchar todo seguido» repite las preguntas en ON.', 'Cambia la velocidad, el orden y la visibilidad de pronunciación y traducción.'], ['Ir al modo estudio', '#/estudio']],
  ['examen', 'Modo examen', ['Las respuestas permanecen ocultas hasta que pulsas «Revelar respuesta».', 'Califícate como correcta, parcialmente correcta o incorrecta. Las parciales valen la mitad.', 'El temporizador es opcional. Al final puedes repetir solo las incorrectas.'], ['Ir al modo examen', '#/examen']],
  ['memorizacion', 'Memorización', ['Elige cuántas palabras se ocultan. Pulsa una palabra oculta para revelarla o pide una pista.', 'Primero aparecen las preguntas que más te cuestan y las olvidadas vuelven a salir.'], ['Ir a Memorización', '#/memorizacion']],
  ['simulacion', 'Simulación oral y grabaciones', ['Escuchas la pregunta y respondes en voz alta. El texto queda oculto hasta que pidas verlo.', 'Grabar es opcional, requiere tu permiso y conserva las 3 últimas por pregunta.', 'La respuesta esperada se revisa al final. La aplicación no califica tu pronunciación.'], ['Ir a la simulación', '#/simulacion']],
  ['progreso', 'Progreso', ['El dominio sube cuando aciertas y baja cuando fallas.', '«Requieren refuerzo» reúne las preguntas con poco dominio o falladas la última vez.', 'Puedes reiniciar el progreso de una evaluación sin borrar sus preguntas.'], ['Ir a Mi progreso', '#/progreso']],
  ['intercambio', 'Importar y exportar', ['«Exportar» guarda una evaluación y «Exportar respaldo», todas. No incluyen progreso ni grabaciones.', 'Importa JSON de esta aplicación, CSV con la columna «pregunta» o texto con líneas «P:» y «R:».', 'Importar nunca reemplaza lo que ya tienes. El máximo es 5 MB.'], ['Ir a Mis evaluaciones', '#/evaluaciones']],
  ['voces', 'Voces y configuración', ['Las voces dependen de tu dispositivo. Puedes elegir una por idioma y probarla.', 'Las voces en línea envían el texto a un servicio externo y vienen desactivadas.'], ['Ir a Configuración', '#/configuracion']],
  ['datos', 'Tus datos y privacidad', ['Todo se guarda en este navegador, sin cifrar y sin cuentas.', 'Borrar los datos del navegador puede eliminarlo: exporta respaldos.', 'En Configuración puedes borrar las grabaciones o todos los datos de esta aplicación.'], ['Ir a Configuración', '#/configuracion']],
  ['teclado', 'Uso con teclado', ['Tab y Mayús+Tab recorren los controles; Intro o la barra espaciadora los activan.', 'El primer Tab ofrece «Saltar al contenido».', 'Escape cierra la guía, los diálogos y las ayudas.'], null]
]);

export function vistaAyuda(vista, parametro, { verGuia }) {
  vista.append(
    crear('h1', { texto: 'Centro de ayuda' }),
    crear('div', { clase: 'fila' }, boton('Volver a ver la guía', verGuia, { clase: 'boton-primario' })),
    ...temasAyuda.map(([id, titulo, puntos, enlace]) => crear('details', { clase: 'tarjeta tema-ayuda', 'data-tema-ayuda': id, open: parametro === id },
      crear('summary', { texto: titulo }),
      crear('ul', {}, puntos.map(texto => crear('li', { texto }))),
      enlace ? enlaceBoton(...enlace) : null)));
}
