const fija = ruta => async () => ruta;

async function rutaEditor({ repositorio }) {
  const [primera] = await repositorio.listarEvaluaciones();
  return primera ? `editar/${primera.id}` : 'evaluaciones';
}

export const pasos = Object.freeze([
  {
    id: 'bienvenida',
    titulo: 'Te damos la bienvenida',
    texto: 'PractPruebOral te ayuda a preparar evaluaciones orales y escritas con tus propias preguntas. Todo se guarda en este navegador. Este recorrido dura un par de minutos y puedes omitirlo cuando quieras.',
    objetivos: []
  },
  {
    id: 'secciones',
    titulo: 'Las secciones',
    texto: 'Desde aquí pasas de crear tus evaluaciones a estudiarlas, ponerte a prueba y revisar tu avance.',
    ruta: fija('inicio'),
    objetivos: ['#navegacion', '#alternar-menu']
  },
  {
    id: 'crear',
    titulo: 'Crea una evaluación',
    texto: 'Pulsa «Nueva evaluación» y dale nombre, asignatura, idioma y, si quieres, fecha. Los cambios se guardan solos.',
    ruta: fija('evaluaciones'),
    objetivos: ['[data-guia="nueva"]']
  },
  {
    id: 'preguntas',
    titulo: 'Preguntas y respuestas',
    texto: 'Dentro de cada evaluación agregas preguntas, con varias respuestas o ninguna, pronunciación y traducción. Puedes ordenarlas y desactivarlas. Si aún no tienes ninguna, los ejemplos ficticios sirven para probar.',
    ruta: rutaEditor,
    objetivos: ['[data-guia="agregar-pregunta"]', '[data-guia="ejemplos"]']
  },
  {
    id: 'estudio',
    titulo: 'Modo estudio',
    texto: 'Lee y escucha preguntas y respuestas, ajusta la velocidad, repite en bucle y elige con ON/OFF qué se repite.',
    ruta: fija('estudio'),
    objetivos: ['[data-guia="escuchar-todo"]', 'main h1']
  },
  {
    id: 'examen',
    titulo: 'Modo examen',
    texto: 'Responde sin ver la solución, revélala y califícate. Al final puedes repetir solo las incorrectas.',
    ruta: fija('examen'),
    objetivos: ['[data-guia="comenzar-examen"]', 'main h1']
  },
  {
    id: 'memorizacion',
    titulo: 'Memorización',
    texto: 'Oculta palabras poco a poco, pide pistas y repite más lo que te cuesta.',
    ruta: fija('memorizacion'),
    objetivos: ['[data-guia="comenzar-memorizacion"]', 'main h1']
  },
  {
    id: 'simulacion',
    titulo: 'Simulación oral',
    texto: 'Escucha cada pregunta y responde en voz alta contra el reloj. Si quieres, graba tu respuesta: no sale de tu equipo.',
    ruta: fija('simulacion'),
    objetivos: ['[data-guia="comenzar-simulacion"]', 'main h1']
  },
  {
    id: 'progreso',
    titulo: 'Tu progreso',
    texto: 'Revisa tu dominio, el tiempo de estudio, las preguntas pendientes y las que necesitan refuerzo.',
    ruta: fija('progreso'),
    objetivos: ['[data-cifras]', 'main h1']
  },
  {
    id: 'intercambio',
    titulo: 'Importar y exportar',
    texto: 'Importa archivos JSON, CSV o de texto y exporta respaldos para compartir o cambiar de equipo. No incluyen tu progreso ni tus grabaciones.',
    ruta: fija('evaluaciones'),
    objetivos: ['[data-guia="intercambio"]']
  },
  {
    id: 'ayuda',
    titulo: 'La ayuda siempre a mano',
    texto: 'En «Ayuda» encuentras las instrucciones por función y la opción «Volver a ver la guía».',
    ruta: fija('inicio'),
    objetivos: ['#alternar-ayuda']
  }
]);
