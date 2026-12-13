export function crear(etiqueta, propiedades = {}, ...hijos) {
  const elemento = document.createElement(etiqueta);
  for (const [nombre, valor] of Object.entries(propiedades)) {
    if (nombre === 'valor' || valor === undefined || valor === null || valor === false) continue;
    if (nombre === 'clase') elemento.className = valor;
    else if (nombre === 'texto') elemento.textContent = valor;
    else if (nombre === 'al') for (const [evento, manejador] of Object.entries(valor)) elemento.addEventListener(evento, manejador);
    else if (nombre === 'marcado') elemento.checked = valor;
    else elemento.setAttribute(nombre, valor === true ? '' : String(valor));
  }
  elemento.append(...hijos.flat(Infinity).filter(hijo => hijo !== null && hijo !== undefined && hijo !== false));
  if (propiedades.valor !== undefined) elemento.value = propiedades.valor;
  return elemento;
}

export function boton(texto, alPulsar, propiedades = {}) {
  return crear('button', { type: 'button', texto, al: { click: alPulsar }, ...propiedades });
}
