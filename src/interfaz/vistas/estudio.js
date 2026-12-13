import { crear, boton } from '../dom.js';
import { campo, selector, casilla } from '../componentes.js';
import { prepararPractica } from '../selector-evaluacion.js';
import { controlesAudio, botonEscuchar } from '../controles-audio.js';
import { ayudaContextual } from '../ayuda-contextual.js';
import { textoEnIdioma, apoyos } from '../bloques.js';
import { iniciarSesion } from '../sesion.js';
import { preguntasPracticables, temasDe } from '../../dominio/modelo.js';
import { ordenar } from '../../dominio/sesiones.js';

export async function vistaEstudio(vista, parametro, contexto) {
  const evaluacion = await prepararPractica(vista, parametro, contexto, 'Modo estudio', 'estudio');
  if (!evaluacion) return undefined;

  const { reproductor, ajustes } = contexto;
  const { idioma } = evaluacion;
  const sesion = iniciarSesion(contexto, evaluacion, 'estudio');
  const lista = crear('div', {});
  let tema = '';
  let aleatorio = false;
  let bucle = false;
  let preguntas = preguntasPracticables(evaluacion);

  const audio = controlesAudio(vista, contexto);
  const elementosDe = pregunta => [pregunta.enunciado, ...pregunta.respuestas.map(respuesta => respuesta.texto)]
    .filter(Boolean)
    .map(texto => ({ texto, idioma, pregunta }));

  function escuchar(id, elementos, incluir) {
    for (const pregunta of new Set(elementos.map(elemento => elemento.pregunta))) sesion.anotar(pregunta.id);
    const [primero] = elementos;
    reproductor.reproducir({
      id,
      elementos,
      bucle: () => bucle && (incluir || primero.pregunta.enBucle),
      incluir: incluir ? fragmento => fragmento.pregunta.enBucle : undefined
    });
  }

  function tarjeta(pregunta, dato, texto, etiqueta, id) {
    return crear('article', { clase: 'tarjeta' },
      crear('p', { clase: 'etiqueta', texto: etiqueta }),
      textoEnIdioma(texto, idioma),
      apoyos(dato, idioma, ajustes),
      botonEscuchar('▶ Escuchar', id, () => escuchar(id, [{ texto, idioma, pregunta }])));
  }

  function bloque(pregunta, indice) {
    const interruptor = boton('', async () => {
      pregunta.enBucle = !pregunta.enBucle;
      reflejarInterruptor();
      await contexto.repositorio.marcarBucle(evaluacion.id, pregunta.id, pregunta.enBucle);
    }, { clase: 'interruptor', role: 'switch', 'aria-label': `Incluir la pregunta ${indice + 1} en el bucle` });
    const seccion = crear('section', { id: `pregunta-${indice + 1}`, tabindex: '-1', 'data-estudio': pregunta.id });
    function reflejarInterruptor() {
      interruptor.textContent = pregunta.enBucle ? 'Bucle: ON' : 'Bucle: OFF';
      interruptor.setAttribute('aria-checked', String(pregunta.enBucle));
      seccion.classList.toggle('sin-bucle', !pregunta.enBucle);
    }
    reflejarInterruptor();
    const respuestas = pregunta.respuestas.filter(respuesta => respuesta.texto);
    const completa = `completa-${pregunta.id}`;
    seccion.append(
      crear('div', { clase: 'encabezado-pregunta' }, crear('h2', { texto: `${indice + 1}. ${pregunta.tema || 'Pregunta'}` }), interruptor),
      ...[pregunta.instruccion && textoEnIdioma(pregunta.instruccion, idioma, 'preformateado'),
        ajustes.verTraduccion && pregunta.traduccionInstruccion && crear('p', { clase: 'suave preformateado', texto: pregunta.traduccionInstruccion })].filter(Boolean),
      tarjeta(pregunta, pregunta, pregunta.enunciado, pregunta.etiqueta || 'Pregunta', pregunta.id),
      ...respuestas.map((respuesta, posicion) => tarjeta(pregunta, respuesta, respuesta.texto, respuestas.length > 1 ? `Respuesta · parte ${posicion + 1}` : 'Respuesta', respuesta.id)));
    if (respuestas.length > 1) {
      seccion.append(botonEscuchar('▶ Escuchar respuesta completa', completa,
        () => escuchar(completa, respuestas.map(respuesta => ({ texto: respuesta.texto, idioma, pregunta })))));
    }
    return seccion;
  }

  function pintar() {
    lista.replaceChildren(...preguntas.map(bloque));
    audio.reflejar();
  }

  function reordenar() {
    reproductor.detener();
    preguntas = ordenar(preguntasPracticables(evaluacion, tema), aleatorio);
    pintar();
  }

  const botonBucle = boton('🔁 Bucle desactivado', () => {
    bucle = !bucle;
    botonBucle.textContent = bucle ? '🔁 Bucle activado' : '🔁 Bucle desactivado';
    botonBucle.setAttribute('aria-pressed', String(bucle));
  }, { 'aria-pressed': 'false' });
  const botonOrden = boton('Orden: secuencial', () => {
    aleatorio = !aleatorio;
    botonOrden.textContent = aleatorio ? 'Orden: aleatorio' : 'Orden: secuencial';
    reordenar();
  });

  const escucharTodo = botonEscuchar('▶ Escuchar todo seguido', 'todo', () => escuchar('todo', preguntas.flatMap(elementosDe), true));
  escucharTodo.dataset.guia = 'escuchar-todo';

  vista.append(
    campo('Tema o unidad', selector([['', 'Todos'], ...temasDe(evaluacion).map(nombre => [nombre, nombre])], tema, valor => { tema = valor; reordenar(); })),
    crear('div', { clase: 'fila' },
      casilla('Ver pronunciación', ajustes.verPronunciacion, async valor => { await contexto.guardarAjustes({ verPronunciacion: valor }); pintar(); }),
      casilla('Ver traducción', ajustes.verTraduccion, async valor => { await contexto.guardarAjustes({ verTraduccion: valor }); pintar(); })),
    crear('p', { clase: 'suave', texto: 'Con el bucle activado, «Escuchar todo seguido» repite solo las preguntas en ON. Sin bucle se escuchan todas una vez.' }),
    crear('div', { clase: 'fila controles-audio', role: 'group', 'aria-label': 'Opciones de reproducción' },
      escucharTodo,
      botonBucle,
      ayudaContextual('bucle y ON/OFF', 'El bucle repite sin parar. Cada pregunta tiene un interruptor: en OFF queda fuera de la repetición, pero puedes escucharla igual.'),
      botonOrden,
      boton('🎲 Pregunta al azar', () => {
        const destino = lista.children[Math.floor(Math.random() * lista.children.length)];
        destino.scrollIntoView({ block: 'start' });
        destino.focus({ preventScroll: true });
      }),
      ...audio.elementos),
    lista);
  pintar();

  return async () => {
    audio.cerrar();
    await sesion.cerrar();
  };
}
