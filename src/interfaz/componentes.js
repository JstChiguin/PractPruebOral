import { crear, boton } from './dom.js';

let contadorCampos = 0;

export function campo(rotulo, control, ayuda) {
  contadorCampos += 1;
  control.id ||= `campo-${contadorCampos}`;
  return crear('div', { clase: 'campo' },
    crear('label', { for: control.id, texto: rotulo }),
    control,
    ayuda ? crear('small', { texto: ayuda }) : null);
}

export function selector(lista, valor, alCambiar, propiedades = {}) {
  return crear('select', { valor: String(valor), al: { change: evento => alCambiar(evento.target.value) }, ...propiedades },
    lista.map(([opcion, texto]) => crear('option', { value: opcion, texto })));
}

export function casilla(rotulo, marcada, alCambiar) {
  return crear('label', { clase: 'casilla' },
    crear('input', { type: 'checkbox', marcado: marcada, al: { change: evento => alCambiar(evento.target.checked) } }),
    rotulo);
}

export function estadoVacio(mensaje, ...acciones) {
  return crear('div', { clase: 'vacio' }, crear('p', { texto: mensaje }), crear('div', { clase: 'fila' }, acciones));
}

export function enlaceBoton(texto, destino, clase = 'boton') {
  return crear('a', { href: destino, texto, clase });
}

export function avisar(mensaje) {
  const zona = document.getElementById('avisos');
  const aviso = crear('div', { clase: 'aviso', texto: mensaje });
  zona.append(aviso);
  window.setTimeout(() => aviso.remove(), 6000);
}

export function confirmar({ titulo, mensaje, aceptar = 'Aceptar', peligro = false, palabra = '' }) {
  return new Promise(resolver => {
    const dialogo = crear('dialog', { 'aria-labelledby': 'titulo-dialogo' });
    const entrada = palabra ? crear('input', { type: 'text', autocomplete: 'off' }) : null;
    const botonAceptar = boton(aceptar, () => dialogo.close('aceptar'), { clase: peligro ? 'boton-peligro' : 'boton-primario' });
    if (entrada) {
      botonAceptar.disabled = true;
      entrada.addEventListener('input', () => { botonAceptar.disabled = entrada.value.trim() !== palabra; });
    }
    dialogo.append(
      crear('h2', { id: 'titulo-dialogo', texto: titulo }),
      crear('p', { texto: mensaje }),
      ...(entrada ? [campo(`Escribe ${palabra} para confirmar`, entrada)] : []),
      crear('div', { clase: 'fila' }, boton('Cancelar', () => dialogo.close(''), { autofocus: true }), botonAceptar));
    dialogo.addEventListener('close', () => {
      dialogo.remove();
      resolver(dialogo.returnValue === 'aceptar');
    });
    document.body.append(dialogo);
    dialogo.showModal();
  });
}
