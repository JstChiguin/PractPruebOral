import { crear, boton } from '../dom.js';
import { campo, selector, enlaceBoton, confirmar, avisar } from '../componentes.js';
import { prepararPractica } from '../selector-evaluacion.js';
import { controlesAudio, botonEscuchar } from '../controles-audio.js';
import { ayudaContextual } from '../ayuda-contextual.js';
import { textoEnIdioma, respuestasModelo } from '../bloques.js';
import { iniciarSesion } from '../sesion.js';
import { grabacionDisponible, iniciarGrabacion } from '../../audio/grabadora.js';
import { preguntasPracticables, temasDe } from '../../dominio/modelo.js';
import { ordenar } from '../../dominio/sesiones.js';
import { calificaciones } from '../../dominio/calificaciones.js';

export async function vistaSimulacion(vista, parametro, contexto) {
  const evaluacion = await prepararPractica(vista, parametro, contexto, 'Simulación oral', 'simulacion');
  if (!evaluacion) return undefined;

  const { idioma } = evaluacion;
  const { repositorio, reproductor } = contexto;
  const zona = crear('div', {});
  const audio = controlesAudio(vista, contexto);
  const opciones = { orden: 'secuencial', tema: '' };
  const direcciones = new Set();
  let sesion = null;
  let cuenta = null;
  let dejarDeEsperar = null;
  let grabacion = null;
  let paso = 0;
  let microfonoAceptado = false;

  function detenerCuenta() {
    window.clearInterval(cuenta);
    cuenta = null;
    dejarDeEsperar?.();
    dejarDeEsperar = null;
  }

  async function terminarGrabacion(guardar = true) {
    const actual = grabacion;
    grabacion = null;
    if (!actual) return;
    const sonido = await actual.control.detener();
    if (!guardar || !sonido.size) return;
    try {
      await repositorio.guardarGrabacion({ evaluacionId: evaluacion.id, preguntaId: actual.preguntaId, audio: sonido });
    } catch {
      avisar('No se pudo guardar la grabación. Puede que falte espacio.');
    }
  }

  function liberarDirecciones() {
    for (const direccion of direcciones) URL.revokeObjectURL(direccion);
    direcciones.clear();
  }

  function preparacion() {
    liberarDirecciones();
    const tiempo = crear('input', { type: 'number', min: 5, max: 600, valor: contexto.ajustes.tiempoRespuesta });
    zona.replaceChildren(
      crear('div', { clase: 'rejilla' },
        campo('Orden', selector([['secuencial', 'Secuencial'], ['aleatorio', 'Aleatorio']], opciones.orden, valor => { opciones.orden = valor; })),
        campo('Segundos para responder', tiempo),
        campo('Tema o unidad', selector([['', 'Todos'], ...temasDe(evaluacion).map(nombre => [nombre, nombre])], opciones.tema, valor => { opciones.tema = valor; }))),
      crear('p', { clase: 'nota', texto: 'Escucharás cada pregunta y responderás en voz alta. La respuesta esperada se muestra al final. La aplicación no califica tu pronunciación: te evalúas tú.' }),
      ayudaContextual('tiempo y grabación', 'La cuenta empieza cuando termina de sonar la pregunta. Grabar es opcional, pide permiso y la grabación no sale de este equipo.'),
      boton('Comenzar simulación', async () => {
        const segundos = Math.min(600, Math.max(5, Math.round(Number(tiempo.value)) || 30));
        await contexto.guardarAjustes({ tiempoRespuesta: segundos });
        await sesion?.cerrar();
        sesion = iniciarSesion(contexto, evaluacion, 'simulacion');
        mostrarPregunta(ordenar(preguntasPracticables(evaluacion, opciones.tema), opciones.orden === 'aleatorio'), 0);
      }, { clase: 'boton-primario', 'data-guia': 'comenzar-simulacion' }));
  }

  function mostrarPregunta(preguntas, indice) {
    detenerCuenta();
    paso += 1;
    const propio = paso;
    const pregunta = preguntas[indice];
    const limite = contexto.ajustes.tiempoRespuesta;
    const marcador = crear('p', { clase: 'cronometro', role: 'timer', texto: 'Escucha la pregunta…' });
    const texto = textoEnIdioma(pregunta.enunciado, idioma);
    texto.hidden = true;
    const verTexto = boton('Ver texto', () => {
      texto.hidden = !texto.hidden;
      verTexto.textContent = texto.hidden ? 'Ver texto' : 'Ocultar texto';
    });
    const estadoGrabacion = crear('p', { clase: 'suave', role: 'status' });
    const grabar = boton('🎙 Grabar mi respuesta', alternarGrabacion, { 'data-grabar': '', disabled: !grabacionDisponible() });
    if (!grabacionDisponible()) estadoGrabacion.textContent = 'Este navegador no permite grabar.';

    function contar() {
      detenerCuenta();
      const fin = Date.now() + limite * 1000;
      const marcar = () => {
        const restante = Math.max(0, Math.ceil((fin - Date.now()) / 1000));
        marcador.textContent = restante ? `⏱ ${restante} s` : '⏱ Se acabó el tiempo';
        if (!restante) window.clearInterval(cuenta);
      };
      marcar();
      cuenta = window.setInterval(marcar, 250);
    }

    function preguntar() {
      detenerCuenta();
      marcador.textContent = 'Escucha la pregunta…';
      reproductor.detener();
      reproductor.reproducir({ id: pregunta.id, elementos: [{ texto: pregunta.enunciado, idioma }] });
      if (reproductor.estado.id !== pregunta.id) {
        texto.hidden = false;
        contar();
        return;
      }
      dejarDeEsperar = reproductor.observar(({ estado }) => { if (estado === 'detenido') contar(); });
    }

    async function alternarGrabacion() {
      if (grabacion) {
        grabar.disabled = true;
        await terminarGrabacion();
        grabar.disabled = false;
        grabar.textContent = '🎙 Grabar mi respuesta';
        estadoGrabacion.classList.remove('grabando');
        estadoGrabacion.textContent = 'Grabación guardada solo en este navegador. Podrás escucharla al final.';
        return;
      }
      if (!microfonoAceptado) {
        microfonoAceptado = await confirmar({ titulo: 'Usar el micrófono', mensaje: 'La grabación se guarda solo en este navegador y no se envía a ningún servidor. Se conservan las 3 últimas por pregunta.', aceptar: 'Permitir grabar' });
        if (!microfonoAceptado || propio !== paso) return;
      }
      reproductor.detener();
      grabar.disabled = true;
      try {
        const control = await iniciarGrabacion();
        if (propio !== paso) {
          await control.detener();
          return;
        }
        grabacion = { control, preguntaId: pregunta.id };
        grabar.textContent = '⏹ Detener grabación';
        estadoGrabacion.classList.add('grabando');
        estadoGrabacion.textContent = '● Grabando';
      } catch {
        estadoGrabacion.textContent = 'No se pudo usar el micrófono. Revisa el permiso del navegador.';
      }
      grabar.disabled = false;
    }

    async function seguir(destino) {
      paso += 1;
      detenerCuenta();
      reproductor.detener();
      for (const control of zona.querySelectorAll('button')) control.disabled = true;
      await terminarGrabacion();
      if (destino < preguntas.length) mostrarPregunta(preguntas, destino);
      else await revisar(preguntas);
    }

    zona.replaceChildren(
      crear('h2', { tabindex: '-1', texto: `Pregunta ${indice + 1} de ${preguntas.length}` }),
      marcador,
      crear('article', { clase: 'tarjeta' }, texto, crear('div', { clase: 'fila' }, boton('🔊 Repetir pregunta', preguntar), verTexto)),
      crear('div', { clase: 'fila' },
        grabar,
        boton(indice + 1 < preguntas.length ? 'Siguiente pregunta' : 'Terminar y revisar', () => seguir(indice + 1), { clase: 'boton-primario' }),
        indice + 1 < preguntas.length ? boton('Terminar ahora', () => seguir(preguntas.length)) : null),
      estadoGrabacion);
    zona.querySelector('h2').focus();
    sesion.anotar(pregunta.id);
    preguntar();
  }

  async function grabacionesDe(pregunta) {
    const contenedor = crear('div', { 'data-grabaciones': '' });
    const lista = await repositorio.listarGrabaciones(evaluacion.id, pregunta.id);
    for (const registro of lista) {
      const direccion = URL.createObjectURL(registro.audio);
      direcciones.add(direccion);
      const fila = crear('div', {},
        crear('p', { clase: 'suave', texto: `Tu respuesta del ${new Date(registro.fecha).toLocaleString('es')}` }),
        crear('audio', { controls: true, src: direccion }),
        boton('Eliminar grabación', async () => {
          if (!await confirmar({ titulo: 'Eliminar grabación', mensaje: 'No se puede deshacer.', aceptar: 'Eliminar', peligro: true })) return;
          await repositorio.eliminarGrabacion(registro.id);
          fila.remove();
        }, { clase: 'boton-peligro' }));
      contenedor.append(fila);
    }
    return contenedor;
  }

  async function revisar(preguntas) {
    const bloques = await Promise.all(preguntas.map(async (pregunta, indice) => crear('article', { clase: 'tarjeta', 'data-revision': pregunta.id },
      crear('h3', { texto: `${indice + 1}. ${pregunta.enunciado}` }),
      botonEscuchar('▶ Escuchar pregunta', pregunta.id, () => reproductor.reproducir({ id: pregunta.id, elementos: [{ texto: pregunta.enunciado, idioma }] })),
      await grabacionesDe(pregunta),
      crear('details', {},
        crear('summary', { texto: 'Ver respuesta esperada' }),
        respuestasModelo(pregunta, idioma, contexto.ajustes),
        pregunta.respuestas.some(respuesta => respuesta.texto)
          ? botonEscuchar('▶ Escuchar respuesta', `modelo-${pregunta.id}`, () => reproductor.reproducir({ id: `modelo-${pregunta.id}`, elementos: pregunta.respuestas.filter(respuesta => respuesta.texto).map(respuesta => ({ texto: respuesta.texto, idioma })) }))
          : null),
      crear('div', { clase: 'fila' }, Object.entries(calificaciones).map(([valor, rotulo]) => boton(rotulo, async evento => {
        for (const control of evento.target.parentElement.children) control.setAttribute('aria-pressed', String(control === evento.target));
        for (const control of evento.target.parentElement.children) control.disabled = true;
        await sesion.anotar(pregunta.id, valor);
      }, { 'aria-pressed': 'false', 'data-calificacion': valor }))))));
    zona.replaceChildren(
      crear('h2', { tabindex: '-1', texto: 'Revisión' }),
      crear('p', { clase: 'suave', texto: 'Compara tu respuesta con la esperada y califícate si quieres.' }),
      ...bloques,
      crear('div', { clase: 'fila' },
        boton('Nueva simulación', async () => { await sesion.cerrar(); preparacion(); }, { clase: 'boton-primario' }),
        enlaceBoton('Ver mi progreso', '#/progreso')));
    audio.reflejar();
    zona.querySelector('h2').focus();
  }

  vista.append(crear('div', { clase: 'fila' }, audio.elementos), zona);
  preparacion();
  return async () => {
    paso += 1;
    detenerCuenta();
    audio.cerrar();
    await terminarGrabacion(false);
    liberarDirecciones();
    await sesion?.cerrar();
  };
}
