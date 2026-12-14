import { configuracion } from './configuracion.js';
import { crearRepositorio } from './datos/repositorio.js';
import { normalizarAjustes } from './datos/ajustes.js';
import { crearCatalogoVoces } from './audio/voces.js';
import { crearReproductor } from './audio/reproductor.js';
import { avisar } from './interfaz/componentes.js';
import { iniciarEnrutador } from './interfaz/enrutador.js';
import { prepararDesplazamiento } from './interfaz/desplazamiento.js';
import { prepararMarco, aplicarTema } from './interfaz/marco.js';
import { vistaInicio } from './interfaz/vistas/inicio.js';
import { vistaEvaluaciones } from './interfaz/vistas/evaluaciones.js';
import { vistaEditor } from './interfaz/vistas/editor.js';
import { vistaEstudio } from './interfaz/vistas/estudio.js';
import { vistaExamen } from './interfaz/vistas/examen.js';
import { vistaMemorizacion } from './interfaz/vistas/memorizacion.js';
import { vistaSimulacion } from './interfaz/vistas/simulacion.js';
import { vistaProgreso } from './interfaz/vistas/progreso.js';
import { vistaConfiguracion } from './interfaz/vistas/configuracion.js';
import { vistaAyuda } from './interfaz/vistas/ayuda.js';
import { crearRecorrido } from './interfaz/guia/recorrido.js';
import { vistaAcerca } from './interfaz/vistas/acerca.js';

const rutas = {
  inicio: vistaInicio,
  evaluaciones: vistaEvaluaciones,
  editar: vistaEditor,
  estudio: vistaEstudio,
  examen: vistaExamen,
  memorizacion: vistaMemorizacion,
  simulacion: vistaSimulacion,
  progreso: vistaProgreso,
  configuracion: vistaConfiguracion,
  ayuda: vistaAyuda,
  acerca: vistaAcerca
};

async function iniciar() {
  const contenedor = document.getElementById('contenido');
  let temaVisible = aplicarTema('auto');
  let contexto = null;
  prepararMarco({
    verGuia: () => contexto?.verGuia(),
    alternarTema: async () => {
      const tema = temaVisible === 'claro' ? 'oscuro' : 'claro';
      temaVisible = aplicarTema(tema);
      await contexto?.guardarAjustes({ tema });
    }
  });
  prepararDesplazamiento();
  if (window.top !== window.self) {
    contenedor.textContent = 'Por seguridad, abre la aplicación en su propia pestaña.';
    return;
  }
  try {
    const repositorio = await crearRepositorio(configuracion.baseDatos, { alCerrarPorOtraPestana: () => window.location.reload() });
    const ajustes = normalizarAjustes(await repositorio.leerAjustes());
    const voces = crearCatalogoVoces(window.speechSynthesis);
    const reproductor = crearReproductor({
      sintetizador: window.speechSynthesis,
      crearMensaje: texto => new SpeechSynthesisUtterance(texto),
      obtenerAjustes: () => ajustes,
      obtenerVoces: voces.listar,
      avisar
    });
    let enrutador = null;
    let recorrido = null;
    contexto = {
      repositorio,
      ajustes,
      voces,
      reproductor,
      recargar: () => enrutador.recargar(),
      guiaActiva: false,
      verGuia: () => recorrido.iniciar(),
      async guardarAjustes(parcial) {
        Object.assign(ajustes, parcial);
        await repositorio.guardarAjustes(ajustes);
      },
      cambiarTema(tema) {
        temaVisible = aplicarTema(tema);
        return contexto.guardarAjustes({ tema });
      }
    };
    temaVisible = aplicarTema(ajustes.tema);
    window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => { temaVisible = aplicarTema(ajustes.tema); });
    recorrido = crearRecorrido({ contexto, contenedor });
    enrutador = iniciarEnrutador({ rutas, contenedor, contexto });
    if (!ajustes.guiaVista) {
      const pedida = window.location.hash.split('/')[1];
      recorrido.alCargar(Object.hasOwn(rutas, pedida ?? '') ? pedida : 'inicio');
    }
  } catch (error) {
    console.error('No se pudo abrir el almacenamiento', error.name);
    contenedor.textContent = 'No se pudo abrir el almacenamiento local. Revisa que el navegador no esté bloqueando los datos del sitio y recarga la página.';
  }
}

iniciar();
