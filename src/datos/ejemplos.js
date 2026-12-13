const respuesta = (texto, pronunciacion = '', traduccion = '') => ({ texto, pronunciacion, traduccion });

export const ejemplos = Object.freeze([
  {
    nombre: 'Ejemplo · Oral de inglés',
    asignatura: 'Inglés',
    descripcion: 'Preguntas y respuestas ficticias sobre planes y actividades cotidianas.',
    idioma: 'en-US',
    preguntas: [
      {
        tema: 'Planes para el futuro',
        etiqueta: 'Pregunta que haces',
        instruccion: 'Ask your partner about their plans.',
        traduccionInstruccion: 'Pregunta a tu pareja de práctica sobre sus planes.',
        enunciado: 'What are your plans for next summer?',
        pronunciacion: 'Uát ar yor plans for nekst sámer?',
        traduccion: '¿Cuáles son tus planes para el próximo verano?'
      },
      {
        tema: 'Pasado continuo',
        etiqueta: 'Pregunta que te hacen',
        enunciado: 'What were you doing yesterday at 7 p.m.?',
        pronunciacion: 'Uát uer iu dúing yésterdei at séven pi em?',
        traduccion: '¿Qué estabas haciendo ayer a las 7 de la tarde?',
        respuestas: [
          respuesta('I was cooking dinner with a friend.', 'Ai uoz kúking díner uid a frend.', 'Estaba preparando la cena con una amistad.'),
          respuesta('After that, we watched a documentary about the ocean.', 'Áfter dat, ui uótcht a dokiuméntari abáut di óushan.', 'Después vimos un documental sobre el océano.')
        ]
      },
      {
        tema: 'Presente perfecto',
        enunciado: 'Have you visited a museum this year?',
        pronunciacion: 'Jav iu vísited a miusíam dis yir?',
        traduccion: '¿Has visitado un museo este año?',
        respuestas: [respuesta('Yes, I have visited a science museum.', 'Ies, ai jav vísited a sáiens miusíam.', 'Sí, he visitado un museo de ciencias.')]
      }
    ]
  },
  {
    nombre: 'Ejemplo · El ciclo del agua',
    asignatura: 'Ciencias naturales',
    descripcion: 'Preguntas de ejemplo para una interrogación oral.',
    idioma: 'es-ES',
    preguntas: [
      {
        tema: 'Unidad 1 · Fases',
        enunciado: '¿Qué es la evaporación?',
        respuestas: [respuesta('Es el paso del agua del estado líquido al estado gaseoso, principalmente por el calor del Sol.')]
      },
      {
        tema: 'Unidad 1 · Fases',
        enunciado: '¿Qué ocurre durante la condensación?',
        respuestas: [respuesta('El vapor de agua se enfría y forma pequeñas gotas que dan origen a las nubes.')]
      },
      {
        tema: 'Unidad 2 · Exposición',
        enunciado: 'Exposición: explica el recorrido completo de una gota de agua.',
        respuestas: [
          respuesta('Una gota comienza en el mar. El calor la evapora y asciende a la atmósfera. Allí se enfría, se condensa y forma parte de una nube.'),
          respuesta('Más tarde cae como lluvia sobre una montaña, se desliza hasta un río y finalmente regresa al mar, donde el ciclo vuelve a empezar.')
        ]
      }
    ]
  },
  {
    nombre: 'Ejemplo · Presentación en francés',
    asignatura: 'Francés',
    descripcion: 'Presentación personal con un personaje inventado.',
    idioma: 'fr-FR',
    preguntas: [
      { tema: 'Presentación', enunciado: 'Comment vous appelez-vous ?', traduccion: '¿Cómo se llama usted?', respuestas: [respuesta('Je m’appelle Camille.', '', 'Me llamo Camille.')] },
      { tema: 'Presentación', enunciado: 'Où habitez-vous ?', traduccion: '¿Dónde vive usted?', respuestas: [respuesta('J’habite dans une ville près de la mer.', '', 'Vivo en una ciudad cerca del mar.')] }
    ]
  }
]);
