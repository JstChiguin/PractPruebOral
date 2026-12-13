import { iniciarEnrutador } from './interfaz/enrutador.js';
import { prepararMarco, aplicarTema } from './interfaz/marco.js';
import { vistaAcerca } from './interfaz/vistas/acerca.js';

let tema = aplicarTema('auto');
prepararMarco({ alternarTema: () => { tema = aplicarTema(tema === 'claro' ? 'oscuro' : 'claro'); } });
iniciarEnrutador({ rutas: { acerca: vistaAcerca }, contenedor: document.getElementById('contenido'), contexto: {}, inicial: 'acerca' });
