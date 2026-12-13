import { crear, boton } from '../dom.js';
import { campo, selector, enlaceBoton, confirmar } from '../componentes.js';
import { prepararPractica } from '../selector-evaluacion.js';
import { controlesAudio, botonEscuchar } from '../controles-audio.js';
import { ayudaContextual } from '../ayuda-contextual.js';
import { textoEnIdioma, respuestasModelo } from '../bloques.js';
import { iniciarSesion } from '../sesion.js';
import { preguntasPracticables, temasDe } from '../../dominio/modelo.js';
import { ordenar, resumirResultados } from '../../dominio/sesiones.js';
import { calificaciones } from '../../dominio/calificaciones.js';

const formatearReloj = segundos => `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`;

export async function vistaExamen(vista, parametro, contexto) {
  const evaluacion = await prepararPractica(vista, parametro, contexto, 'Modo examen', 'examen');
  if (!evaluacion) return undefined;

  const { idioma } = evaluacion;
  const zona = crear('div', {});
  const audio = controlesAudio(vista, contexto);
  const opciones = { orden: 'secuencial', minutos: '0', tema: '' };
  let sesion = null;
  let reloj = null;

  function detenerReloj() {
    window.clearInterval(reloj);
    reloj = null;
  }

  function preparacion() {
    zona.replaceChildren(
      crear('div', { clase: 'rejilla' },
        campo('Orden', selector([['secuencial', 'Secuencial'], ['aleatorio', 'Aleatorio']], opciones.orden, valor => { opciones.orden = valor; })),
        campo('Temporizador', selector([['0', 'Sin límite'], ...[1, 5, 10, 15, 30, 45, 60].map(valor => [String(valor), `${valor} min`])], opciones.minutos, valor => { opciones.minutos = valor; })),
        campo('Tema o unidad', selector([['', 'Todos'], ...temasDe(evaluacion).map(nombre => [nombre, nombre])], opciones.tema, valor => { opciones.tema = valor; }))),
      crear('div', { clase: 'fila' },
        boton('Comenzar examen', () => comenzar(ordenar(preguntasPracticables(evaluacion, opciones.tema), opciones.orden === 'aleatorio')), { clase: 'boton-primario', 'data-guia': 'comenzar-examen' }),
        ayudaContextual('calificación y tiempo', 'Tú decides la calificación al ver la respuesta; una parcial vale la mitad. El temporizador cubre todo el examen y al agotarse lo termina.')));
  }

  function comenzar(preguntas) {
    sesion = iniciarSesion(contexto, evaluacion, 'examen');
    const actual = sesion;
    const resultados = new Map();
    let indice = 0;
    let terminado = false;
    const limite = Number(opciones.minutos) * 60;
    const fin = Date.now() + limite * 1000;
    const marcador = crear('p', { clase: 'cronometro', role: 'timer', 'aria-label': 'Tiempo restante' });
    const hoja = crear('div', {});

    async function terminar(porTiempo = false) {
      if (terminado) return;
      terminado = true;
      detenerReloj();
      contexto.reproductor.detener();
      await actual.cerrar();
      mostrarResultados(preguntas, resultados, porTiempo);
    }

    function avanzar() {
      if (terminado) return;
      contexto.reproductor.detener();
      indice += 1;
      if (indice >= preguntas.length) terminar();
      else mostrarPregunta();
    }

    function mostrarPregunta() {
      const pregunta = preguntas[indice];
      const respuesta = crear('div', { 'data-respuesta-examen': '' });
      const revelar = boton('Revelar respuesta', () => {
        revelar.disabled = true;
        respuesta.replaceChildren(
          ...respuestasModelo(pregunta, idioma, contexto.ajustes),
          crear('h3', { texto: '¿Cómo respondiste?' }),
          crear('div', { clase: 'fila' }, Object.entries(calificaciones).map(([valor, rotulo]) => boton(rotulo, async () => {
            for (const control of respuesta.querySelectorAll('button')) control.disabled = true;
            resultados.set(pregunta.id, valor);
            await actual.anotar(pregunta.id, valor);
            avanzar();
          }, { 'data-calificacion': valor }))));
      }, { clase: 'boton-primario' });
      hoja.replaceChildren(
        crear('h2', { tabindex: '-1', texto: `Pregunta ${indice + 1} de ${preguntas.length}` }),
        crear('article', { clase: 'tarjeta' },
          textoEnIdioma(pregunta.enunciado, idioma),
          botonEscuchar('▶ Escuchar pregunta', pregunta.id, () => contexto.reproductor.reproducir({ id: pregunta.id, elementos: [{ texto: pregunta.enunciado, idioma }] }))),
        crear('div', { clase: 'fila' }, revelar, boton('Omitir', avanzar), boton('Finalizar examen', async () => {
          if (await confirmar({ titulo: 'Finalizar examen', mensaje: 'Las preguntas restantes quedarán sin calificar.', aceptar: 'Finalizar' })) terminar();
        })),
        respuesta);
      hoja.querySelector('h2').focus();
      audio.reflejar();
    }

    zona.replaceChildren(marcador, hoja);
    if (limite) {
      const marcar = () => {
        const restante = Math.max(0, Math.ceil((fin - Date.now()) / 1000));
        marcador.textContent = `⏱ ${formatearReloj(restante)}`;
        if (!restante) terminar(true);
      };
      marcar();
      reloj = window.setInterval(marcar, 500);
    } else {
      marcador.hidden = true;
    }
    mostrarPregunta();
  }

  function mostrarResultados(preguntas, resultados, porTiempo) {
    const grupos = resumirResultados(preguntas, resultados);
    const puntaje = Math.round((grupos.correcta.length + grupos.parcial.length / 2) / preguntas.length * 100);
    zona.replaceChildren(
      crear('h2', { tabindex: '-1', texto: 'Resultados' }),
      porTiempo ? crear('p', { clase: 'nota alerta', role: 'alert', texto: 'Se acabó el tiempo.' }) : null,
      crear('div', { clase: 'tarjeta', 'data-resultados': '' },
        crear('p', { clase: 'cifra', texto: `${puntaje} %` }),
        crear('p', { texto: `Correctas: ${grupos.correcta.length} · Parciales: ${grupos.parcial.length} · Incorrectas: ${grupos.incorrecta.length} · Sin calificar: ${grupos.sinCalificar.length}` }),
        crear('p', { clase: 'suave', texto: 'Puntaje según tu autoevaluación. Las parciales valen la mitad.' })),
      crear('ul', {}, preguntas.map(pregunta => crear('li', { texto: `${calificaciones[resultados.get(pregunta.id)] ?? 'Sin calificar'}: ${pregunta.enunciado}` }))),
      crear('div', { clase: 'fila' },
        boton('Repetir solo las incorrectas', () => comenzar(ordenar(grupos.incorrecta, opciones.orden === 'aleatorio')), { clase: 'boton-primario', disabled: !grupos.incorrecta.length }),
        boton('Nuevo examen', preparacion),
        enlaceBoton('Ver mi progreso', '#/progreso')));
    zona.querySelector('h2').focus();
  }

  vista.append(zona);
  preparacion();
  return async () => {
    detenerReloj();
    audio.cerrar();
    await sesion?.cerrar();
  };
}
