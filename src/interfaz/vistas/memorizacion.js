import { crear, boton } from '../dom.js';
import { campo, selector, enlaceBoton } from '../componentes.js';
import { prepararPractica } from '../selector-evaluacion.js';
import { ayudaContextual } from '../ayuda-contextual.js';
import { textoEnIdioma } from '../bloques.js';
import { iniciarSesion } from '../sesion.js';
import { preguntasPracticables, temasDe } from '../../dominio/modelo.js';
import { niveles, dividirPalabras, indicesOcultos, priorizar, reencolar } from '../../dominio/memorizacion.js';

const valoraciones = [['correcta', 'La recordé'], ['parcial', 'A medias'], ['incorrecta', 'No la recordé']];

export async function vistaMemorizacion(vista, parametro, contexto) {
  const evaluacion = await prepararPractica(vista, parametro, contexto, 'Memorización', 'memorizacion');
  if (!evaluacion) return undefined;

  const { idioma } = evaluacion;
  const zona = crear('div', {});
  const opciones = { nivel: '2', tema: '' };
  let sesion = null;

  const conRespuesta = () => preguntasPracticables(evaluacion, opciones.tema).filter(pregunta => pregunta.respuestas.some(respuesta => respuesta.texto));

  function preparacion() {
    zona.replaceChildren(
      crear('div', { clase: 'rejilla' },
        campo('Dificultad', selector(niveles, opciones.nivel, valor => { opciones.nivel = valor; })),
        campo('Tema o unidad', selector([['', 'Todos'], ...temasDe(evaluacion).map(nombre => [nombre, nombre])], opciones.tema, valor => { opciones.tema = valor; }))),
      crear('p', { clase: 'suave', texto: 'Aparecen primero las preguntas que te cuestan más. Las que no recuerdes volverán a salir.' }),
      crear('div', { clase: 'fila' },
        boton('Comenzar', comenzar, { clase: 'boton-primario', 'data-guia': 'comenzar-memorizacion' }),
        ayudaContextual('niveles de ocultamiento', 'Cada nivel esconde más palabras. En «Tarjeta» no se ve nada de la respuesta hasta que la muestres.')));
  }

  async function comenzar() {
    const progreso = new Map((await contexto.repositorio.listarProgreso(evaluacion.id)).map(registro => [registro.preguntaId, registro]));
    const preguntas = priorizar(conRespuesta(), progreso);
    if (!preguntas.length) {
      zona.append(crear('p', { clase: 'nota alerta', role: 'alert', texto: 'No hay preguntas con respuesta en esta selección.' }));
      return;
    }
    await sesion?.cerrar();
    sesion = iniciarSesion(contexto, evaluacion, 'memorizacion');
    mostrarTarjeta(preguntas, new Map());
  }

  function respuestaOculta(respuesta, nivel) {
    const partes = dividirPalabras(respuesta.texto, idioma);
    const ocultos = indicesOcultos(partes, nivel, respuesta.id);
    const botones = [];
    const contenido = partes.map((parte, indice) => {
      if (!ocultos.has(indice)) return document.createTextNode(parte.texto);
      const oculta = boton('_'.repeat(Math.min(12, Math.max(3, parte.texto.length))), () => {
        botones.splice(botones.indexOf(oculta), 1);
        oculta.replaceWith(document.createTextNode(parte.texto));
      }, { clase: 'palabra-oculta', 'aria-label': 'Palabra oculta. Pulsa para revelarla' });
      botones.push(oculta);
      return oculta;
    });
    return { elemento: crear('p', { clase: 'texto-principal', lang: idioma }, contenido), botones };
  }

  function mostrarTarjeta(cola, repeticiones) {
    if (!cola.length) return terminar(repeticiones);
    const [pregunta, ...resto] = cola;
    const nivel = Number(opciones.nivel);
    const respuestas = pregunta.respuestas.filter(respuesta => respuesta.texto);
    const zonaRespuesta = crear('div', { 'data-respuesta-memoria': '' });
    const ocultas = nivel ? respuestas.map(respuesta => respuestaOculta(respuesta, nivel)) : [];
    if (nivel) zonaRespuesta.append(...ocultas.map(oculta => oculta.elemento));
    else zonaRespuesta.append(crear('p', { clase: 'suave', texto: 'Intenta recordar la respuesta y luego muéstrala.' }));

    const completa = () => zonaRespuesta.replaceChildren(...respuestas.map(respuesta => textoEnIdioma(respuesta.texto, idioma)));
    const pista = () => {
      const pendiente = ocultas.flatMap(oculta => oculta.botones)[0];
      if (pendiente) return pendiente.click();
      if (!nivel) {
        const inicio = dividirPalabras(respuestas[0].texto, idioma).filter(parte => parte.esPalabra).slice(0, 3).map(parte => parte.texto).join(' ');
        zonaRespuesta.replaceChildren(crear('p', { clase: 'nota', lang: idioma, texto: `Comienza con: ${inicio}…` }));
      }
      return undefined;
    };

    zona.replaceChildren(
      crear('p', { clase: 'suave', texto: `Tarjetas por ver: ${cola.length}` }),
      crear('article', { clase: 'tarjeta', tabindex: '-1', 'aria-label': 'Tarjeta de estudio' },
        crear('p', { clase: 'etiqueta', texto: pregunta.tema || 'Pregunta' }),
        textoEnIdioma(pregunta.enunciado, idioma),
        zonaRespuesta),
      crear('div', { clase: 'fila' }, boton('💡 Pista', pista), boton('Mostrar respuesta', completa)),
      crear('div', { clase: 'fila' }, valoraciones.map(([valor, rotulo]) => boton(rotulo, async evento => {
        for (const control of evento.target.parentElement.children) control.disabled = true;
        const veces = (repeticiones.get(pregunta.id) ?? 0) + 1;
        repeticiones.set(pregunta.id, veces);
        await sesion.anotar(pregunta.id, valor);
        mostrarTarjeta(reencolar(resto, pregunta, valor, veces), repeticiones);
      }, { 'data-calificacion': valor }))),
      boton('Terminar', () => terminar(repeticiones)));
    zona.querySelector('article').focus();
    return undefined;
  }

  async function terminar(repeticiones) {
    await sesion.cerrar();
    const progreso = await contexto.repositorio.listarProgreso(evaluacion.id);
    const porId = new Map(progreso.map(registro => [registro.preguntaId, registro]));
    zona.replaceChildren(
      crear('h2', { tabindex: '-1', texto: 'Ronda terminada' }),
      crear('ul', { 'data-dominio': '' }, evaluacion.preguntas.filter(pregunta => repeticiones.has(pregunta.id))
        .map(pregunta => crear('li', { texto: `${porId.get(pregunta.id)?.dominio ?? 0} % de dominio: ${pregunta.enunciado}` }))),
      crear('div', { clase: 'fila' }, boton('Otra ronda', preparacion, { clase: 'boton-primario' }), enlaceBoton('Ver mi progreso', '#/progreso')));
    zona.querySelector('h2').focus();
    return undefined;
  }

  vista.append(zona);
  preparacion();
  return () => sesion?.cerrar();
}
