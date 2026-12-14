import { crear } from './dom.js';
import { configuracion } from '../configuracion.js';

export const icono = (tamano = 72) => crear('img', { clase: 'icono-app', src: configuracion.icono, alt: '', width: tamano, height: tamano });
