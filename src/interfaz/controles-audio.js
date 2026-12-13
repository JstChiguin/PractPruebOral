import { boton } from './dom.js';
import { selector } from './componentes.js';
import { velocidades } from '../datos/ajustes.js';

export function botonEscuchar(texto, id, alPulsar) {
  return boton(texto, alPulsar, { 'data-audio': id, 'data-texto': texto });
}

export function controlesAudio(vista, contexto) {
  const { reproductor, ajustes } = contexto;
  const pausa = boton('⏸ Pausar', () => (reproductor.estado.estado === 'pausado' ? reproductor.reanudar() : reproductor.pausar()), { 'data-pausa': '' });
  const parar = boton('⏹ Detener', () => reproductor.detener(), { 'data-detener': '' });
  const velocidad = selector(velocidades.map(valor => [String(valor), `Velocidad ${valor}×`]), ajustes.velocidad,
    valor => contexto.guardarAjustes({ velocidad: Number(valor) }), { 'aria-label': 'Velocidad de reproducción' });

  function reflejar({ id, estado }) {
    pausa.disabled = estado === 'detenido';
    parar.disabled = estado === 'detenido';
    pausa.textContent = estado === 'pausado' ? '▶ Reanudar' : '⏸ Pausar';
    for (const control of vista.querySelectorAll('[data-audio]')) {
      const activo = control.dataset.audio === id;
      control.classList.toggle('reproduciendo', activo);
      control.textContent = activo ? '⏹ Detener' : control.dataset.texto;
    }
  }

  const dejarDeObservar = reproductor.observar(reflejar);
  reflejar(reproductor.estado);
  return {
    elementos: [velocidad, pausa, parar],
    reflejar: () => reflejar(reproductor.estado),
    cerrar() {
      dejarDeObservar();
      reproductor.detener();
    }
  };
}
