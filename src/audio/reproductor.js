import { elegirVoz } from './voces.js';

const largoMaximo = 200;

function partirLargo(frase) {
  const partes = [];
  let resto = frase.trim();
  while (resto.length > largoMaximo) {
    const tramo = resto.slice(0, largoMaximo);
    const coma = Math.max(tramo.lastIndexOf(', '), tramo.lastIndexOf('; '), tramo.lastIndexOf('，'));
    const espacio = tramo.lastIndexOf(' ');
    const corte = coma > 60 ? coma + 1 : espacio > 0 ? espacio : largoMaximo;
    partes.push(resto.slice(0, corte).trim());
    resto = resto.slice(corte).trim();
  }
  return resto ? [...partes, resto] : partes;
}

export function dividirEnFragmentos(texto, idioma) {
  const segmentador = new Intl.Segmenter(idioma, { granularity: 'sentence' });
  const fragmentos = [];
  for (const linea of texto.split('\n')) {
    let pendiente = '';
    for (const { segment } of segmentador.segment(linea)) {
      pendiente += segment;
      if (/(^|\s)(\p{L}\.){1,3}\s*$|(^|\s)(Sr|Sra|Dr|Dra|Mr|Mrs|Ms)\.\s*$/u.test(pendiente)) continue;
      fragmentos.push(...partirLargo(pendiente));
      pendiente = '';
    }
    fragmentos.push(...partirLargo(pendiente));
  }
  return fragmentos;
}

const avisosVoz = {
  'sin-lista': 'El navegador todavía no informa sus voces. Vuelve a intentarlo; si persiste, puedes permitir voces en línea en Configuración.',
  'sin-voz': 'Este dispositivo no tiene una voz instalada para este idioma. Puedes agregarla en los ajustes del sistema.',
  bloqueada: 'Para este idioma solo hay voces en línea. Actívalas en Configuración si aceptas que el texto se envíe a un servicio externo.'
};

export function crearReproductor({ sintetizador, crearMensaje, obtenerAjustes, obtenerVoces, avisar, temporizador = globalThis }) {
  let cola = [];
  let indice = 0;
  let turno = 0;
  let espera = null;
  let opciones = {};
  let actual = { id: null, estado: 'detenido' };
  const oyentes = new Set();

  function publicar(estado, id = actual.id) {
    actual = { id: estado === 'detenido' ? null : id, estado };
    for (const oyente of oyentes) oyente(actual);
  }

  function interrumpir() {
    turno += 1;
    if (espera !== null) temporizador.clearTimeout(espera);
    espera = null;
    sintetizador?.cancel();
  }

  function detener() {
    interrumpir();
    cola = [];
    publicar('detenido');
  }

  function siguienteIndice(desde) {
    const enBucle = opciones.bucle?.() ?? false;
    const admite = posicion => !enBucle || (opciones.incluir?.(cola[posicion]) ?? true);
    let posicion = desde;
    while (posicion < cola.length && !admite(posicion)) posicion += 1;
    if (posicion < cola.length) return { posicion };
    if (!enBucle) return { fin: true };
    posicion = 0;
    while (posicion < cola.length && !admite(posicion)) posicion += 1;
    return posicion < cola.length ? { posicion } : { vacio: true };
  }

  function hablar(desde) {
    const resultado = siguienteIndice(desde);
    if (resultado.fin) return detener();
    if (resultado.vacio) {
      detener();
      return avisar('Activa al menos una pregunta para reproducir el bucle.');
    }
    indice = resultado.posicion;
    const fragmento = cola[indice];
    const ajustes = obtenerAjustes();
    const idiomaBase = fragmento.idioma.split('-')[0];
    const { voz, estado } = elegirVoz(obtenerVoces(), fragmento.idioma, { preferida: ajustes.voces[idiomaBase], permitirEnLinea: ajustes.vocesEnLinea });
    if (avisosVoz[estado]) {
      detener();
      return avisar(avisosVoz[estado]);
    }
    const propio = turno;
    const mensaje = crearMensaje(fragmento.texto);
    mensaje.lang = voz?.lang ?? fragmento.idioma;
    if (voz) mensaje.voice = voz;
    mensaje.rate = ajustes.velocidad;
    mensaje.onend = () => {
      if (propio !== turno) return;
      espera = temporizador.setTimeout(() => {
        espera = null;
        if (propio === turno) hablar(indice + 1);
      }, ajustes.pausa);
    };
    mensaje.onerror = () => {
      if (propio !== turno) return;
      detener();
      avisar('No fue posible reproducir el audio en este dispositivo.');
    };
    return sintetizador.speak(mensaje);
  }

  return {
    disponible: Boolean(sintetizador),
    get estado() {
      return actual;
    },
    observar(oyente) {
      oyentes.add(oyente);
      return () => oyentes.delete(oyente);
    },
    reproducir({ id, elementos, bucle, incluir }) {
      if (!sintetizador) return avisar('Este navegador no permite reproducir voz.');
      const repetido = actual.id === id;
      detener();
      if (repetido) return undefined;
      cola = elementos.flatMap(elemento => dividirEnFragmentos(elemento.texto, elemento.idioma).map(texto => ({ ...elemento, texto })));
      if (!cola.length) return avisar('No hay texto para reproducir.');
      opciones = { bucle, incluir };
      publicar('reproduciendo', id);
      return hablar(0);
    },
    pausar() {
      if (actual.estado !== 'reproduciendo') return;
      interrumpir();
      publicar('pausado');
    },
    reanudar() {
      if (actual.estado !== 'pausado') return;
      publicar('reproduciendo');
      hablar(indice);
    },
    detener
  };
}
