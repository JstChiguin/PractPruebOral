import { crear, boton } from '../dom.js';
import { campo, selector, casilla, confirmar, avisar } from '../componentes.js';
import { velocidades, pausas } from '../../datos/ajustes.js';
import { vocesDelIdioma } from '../../audio/voces.js';
import { ayudaContextual } from '../ayuda-contextual.js';
import { nombreIdioma } from '../idiomas.js';
import { exportarRespaldo } from '../intercambio.js';

const muestras = { en: 'This is a voice test.', es: 'Esta es una prueba de voz.', fr: 'Ceci est un test de voix.', pt: 'Este é um teste de voz.', de: 'Dies ist ein Stimmtest.', it: 'Questa è una prova di voce.', zh: '这是一个语音测试。' };

export async function vistaConfiguracion(vista, parametro, contexto) {
  const { ajustes, repositorio, voces, reproductor } = contexto;
  const evaluaciones = await repositorio.listarEvaluaciones();
  const zonaVoces = crear('div', {});

  function pintarVoces() {
    const disponibles = voces.listar();
    const idiomas = new Map();
    for (const idioma of [...evaluaciones.map(evaluacion => evaluacion.idioma), 'en-US', 'es-ES']) {
      const base = idioma.split('-')[0];
      if (!idiomas.has(base)) idiomas.set(base, idioma);
    }
    const detectados = [...new Set(disponibles.map(voz => voz.lang.replace('_', '-')))].sort();
    zonaVoces.replaceChildren(
      ...[...idiomas].map(([base, idioma]) => {
        const candidatas = vocesDelIdioma(disponibles, idioma).filter(voz => voz.localService || ajustes.vocesEnLinea);
        const control = selector(
          [['', 'Automática (prioriza voces locales)'], ...candidatas.map(voz => [voz.name, `${voz.name} (${voz.lang}) · ${voz.localService ? 'local' : 'en línea'}`])],
          ajustes.voces[base] ?? '',
          nombre => contexto.guardarAjustes({ voces: { ...ajustes.voces, [base]: nombre } }));
        return crear('div', {},
          campo(`Voz para ${nombreIdioma(base)}`, control, candidatas.length ? undefined : 'No hay voces permitidas para este idioma.'),
          boton(`Probar ${nombreIdioma(base)}`, () => reproductor.reproducir({ id: `prueba-${base}`, elementos: [{ texto: muestras[base] ?? nombreIdioma(base), idioma }] })));
      }),
      crear('p', { clase: 'suave', texto: detectados.length ? `Idiomas con voz en este dispositivo: ${detectados.join(', ')}.` : 'El navegador no informa las voces instaladas.' }));
  }

  const tiempo = crear('input', { type: 'number', min: 5, max: 600, valor: ajustes.tiempoRespuesta, al: {
    change: evento => {
      const segundos = Math.min(600, Math.max(5, Math.round(Number(evento.target.value)) || 30));
      evento.target.value = String(segundos);
      contexto.guardarAjustes({ tiempoRespuesta: segundos });
    }
  } });

  const estadoAlmacen = crear('p', { clase: 'suave' });
  async function pintarAlmacen() {
    const persistente = await navigator.storage?.persisted?.();
    const uso = await navigator.storage?.estimate?.();
    estadoAlmacen.textContent = `Almacenamiento persistente: ${persistente ? 'activado' : 'no garantizado'}.${uso ? ` Espacio usado por este sitio: ${(uso.usage / 1048576).toFixed(1)} MB.` : ''}`;
  }

  const estadoGrabaciones = crear('p', { clase: 'suave', 'data-grabaciones-guardadas': '' });
  const borrarGrabaciones = boton('Eliminar todas las grabaciones', async () => {
    if (!await confirmar({ titulo: 'Eliminar grabaciones', mensaje: 'Se borrarán todas tus grabaciones de voz. Las evaluaciones y el progreso se conservan.', aceptar: 'Eliminar', peligro: true })) return;
    await repositorio.eliminarGrabaciones();
    await pintarGrabaciones();
    avisar('Grabaciones eliminadas.');
  }, { clase: 'boton-peligro' });
  async function pintarGrabaciones() {
    const cantidad = await repositorio.contarGrabaciones();
    estadoGrabaciones.textContent = `Grabaciones de voz guardadas: ${cantidad}.`;
    borrarGrabaciones.disabled = !cantidad;
  }

  async function eliminarTodo() {
    const aceptado = await confirmar({
      titulo: 'Eliminar todos los datos de esta aplicación',
      mensaje: 'Se borrarán evaluaciones, progreso, historial, grabaciones y ajustes de PractPruebOral en este navegador. No afecta a otros sitios. No se puede deshacer.',
      aceptar: 'Eliminar todo',
      peligro: true,
      palabra: 'ELIMINAR'
    });
    if (!aceptado) return;
    reproductor.detener();
    try {
      await repositorio.eliminarTodo();
      window.location.hash = '#/inicio';
      window.location.reload();
    } catch (error) {
      avisar(error.message || 'No se pudieron eliminar los datos.');
    }
  }

  vista.append(
    crear('h1', { texto: 'Configuración' }),
    crear('h2', { texto: 'Apariencia' }),
    campo('Tema', selector([['auto', 'Según el dispositivo'], ['oscuro', 'Oscuro'], ['claro', 'Claro']], ajustes.tema, tema => contexto.cambiarTema(tema))),
    crear('h2', { texto: 'Audio y práctica' }),
    crear('div', { clase: 'rejilla' },
      campo('Velocidad', selector(velocidades.map(valor => [String(valor), `${valor}×`]), ajustes.velocidad, valor => contexto.guardarAjustes({ velocidad: Number(valor) }))),
      campo('Pausa entre frases', selector(pausas.map(valor => [String(valor), `${valor / 1000} s`]), ajustes.pausa, valor => contexto.guardarAjustes({ pausa: Number(valor) }))),
      campo('Segundos para responder (simulación)', tiempo)),
    casilla('Permitir voces en línea', ajustes.vocesEnLinea, async valor => { await contexto.guardarAjustes({ vocesEnLinea: valor }); pintarVoces(); }),
    crear('p', { clase: 'nota alerta', texto: 'Las voces marcadas «en línea» dependen de un servicio externo del navegador o del sistema, que recibe el texto que se lee. Están desactivadas por defecto.' }),
    zonaVoces,
    crear('h2', { texto: 'Tus datos' }),
    crear('p', { clase: 'nota', texto: 'Los datos viven solo en este navegador. Borrar los datos de navegación puede eliminar tus evaluaciones y progreso.' }),
    estadoAlmacen,
    ayudaContextual('almacenamiento persistente', 'Es una petición para que el navegador no borre los datos cuando le falte espacio. No sustituye a un respaldo.'),
    estadoGrabaciones,
    crear('div', { clase: 'fila' },
      boton('Solicitar almacenamiento persistente', async () => {
        const concedido = await navigator.storage?.persist?.();
        avisar(concedido ? 'El navegador conservará los datos.' : 'El navegador no lo concedió. Exporta respaldos.');
        await pintarAlmacen();
      }),
      boton('Exportar respaldo', () => exportarRespaldo(repositorio)),
      borrarGrabaciones,
      boton('Eliminar todos los datos', eliminarTodo, { clase: 'boton-peligro' })));

  pintarVoces();
  await pintarAlmacen();
  await pintarGrabaciones();
  const dejarDeOir = voces.alCambiar(pintarVoces);
  return () => {
    dejarDeOir();
    reproductor.detener();
  };
}
