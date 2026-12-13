import { crear } from './dom.js';

const espacio = 'http://www.w3.org/2000/svg';

function figura(etiqueta, atributos) {
  const elemento = document.createElementNS(espacio, etiqueta);
  for (const [nombre, valor] of Object.entries(atributos)) elemento.setAttribute(nombre, String(valor));
  return elemento;
}

function barra({ rotulo, valor, texto, clase = 'barra-acento' }, maximo) {
  const dibujo = figura('svg', { role: 'presentation', 'aria-hidden': 'true' });
  const ayuda = figura('title', {});
  ayuda.textContent = `${rotulo}: ${texto}`;
  dibujo.append(
    ayuda,
    figura('rect', { class: 'barra-pista', width: '100%', height: '100%', rx: 4 }),
    figura('rect', { class: clase, width: `${maximo ? Math.min(100, valor / maximo * 100) : 0}%`, height: '100%', rx: 4 }));
  return crear('div', { clase: 'barra-grafico' }, crear('span', { texto: rotulo }), dibujo, crear('span', { texto }));
}

export function graficoBarras(titulo, filas, maximo = Math.max(0, ...filas.map(fila => fila.valor))) {
  return crear('figure', { clase: 'tarjeta', 'aria-label': titulo }, crear('h3', { texto: titulo }), filas.map(fila => barra(fila, maximo)));
}

export function tabla(encabezados, filas) {
  return crear('div', { clase: 'tabla-desplazable', tabindex: '0', role: 'region', 'aria-label': encabezados.join(', ') },
    crear('table', {},
      crear('thead', {}, crear('tr', {}, encabezados.map(texto => crear('th', { scope: 'col', texto })))),
      crear('tbody', {}, filas.map(fila => crear('tr', {}, fila.map(texto => crear('td', { texto })))))));
}
