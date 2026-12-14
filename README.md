<img src="recursos/icono.svg" alt="Icono de PractPruebOral: un auricular" width="96" height="96">

# PractPruebOral

Aplicación web para preparar evaluaciones orales y escritas de cualquier asignatura, carrera o idioma, con tus propias preguntas y sin cuentas ni servidores.

Versión vigente: **v3.0.0**

## Qué problema resuelve

Preparar una interrogación suele significar releer apuntes. Esta aplicación permite escribir las preguntas que pueden salir, escuchar cómo suenan, practicar en voz alta, ponerse a prueba y ver qué falta reforzar.

## Características

- **Mis evaluaciones:** crear, editar, duplicar, eliminar, buscar y filtrar, con guardado automático.
- **Preguntas:** varias respuestas o ninguna, temas o unidades, pronunciación y traducción opcionales, activación individual y reordenamiento. Admite exposiciones y discursos largos.
- **Modo estudio:** audio por frase o secuencia completa, velocidad, pausa, bucle, interruptores ON/OFF y orden aleatorio.
- **Modo examen:** respuestas ocultas, autoevaluación, temporizador opcional, resultados y repetición de las incorrectas.
- **Memorización:** ocultamiento progresivo de palabras, pistas, tarjetas y prioridad para lo más difícil.
- **Simulación oral:** pregunta por audio, tiempo de respuesta, grabación opcional y revisión posterior.
- **Mi progreso:** dominio, autoevaluaciones, tiempo de estudio, pendientes, refuerzo, historial y gráficos.
- **Intercambio:** exportación e importación en JSON e importación desde CSV o texto.
- **Guía y ayuda:** bienvenida y recorrido guiado en la primera visita, centro de ayuda por funcionalidad y explicaciones junto a los controles menos evidentes.
- **Desplazamiento:** botones flotantes para ir al inicio o al final, que solo aparecen cuando hacen falta.
- **Idiomas:** inglés, español, francés, portugués, alemán, italiano, chino mandarín y los que ofrezca el dispositivo.

La aplicación no califica la pronunciación ni la exactitud de las respuestas: la evaluación es de quien estudia.

## Capturas

![Modo estudio](docs/capturas/estudio.png)

| Mis evaluaciones | Modo examen |
|---|---|
| ![Mis evaluaciones](docs/capturas/evaluaciones.png) | ![Modo examen](docs/capturas/examen.png) |

| Mi progreso | Memorización en el celular |
|---|---|
| ![Mi progreso](docs/capturas/progreso.png) | <img src="docs/capturas/movil-memorizacion.png" alt="Memorización en el celular" width="260"> |

![Recorrido guiado](docs/capturas/guia.png)

## Tecnologías

HTML, CSS y JavaScript con módulos ES, sin frameworks ni dependencias en la aplicación. Usa IndexedDB, Web Speech API, MediaRecorder e `Intl.Segmenter`. Para desarrollo: Node.js 22 o superior, `node:test` y `playwright-core`.

## Arquitectura

```
index.html        estructura, navegación, pie y firma
estilos/          base, componentes y vistas
src/dominio/      reglas sin interfaz: modelo, progreso, sesiones, memorización, intercambio
src/datos/        IndexedDB, repositorio, ajustes y ejemplos ficticios
src/audio/        voces, reproductor y grabadora
src/interfaz/     navegación, componentes, gráficos y vistas
recursos/         icono propio de la aplicación
herramientas/     servidor local, construcción y capturas
tests/            pruebas unitarias y de navegador
```

Se usa IndexedDB porque guarda datos estructurados y audio binario, con transacciones. Las evaluaciones, el progreso, el historial, las grabaciones y los ajustes están en tablas separadas, así que un archivo compartido nunca incluye datos personales de estudio.

## Instalación y ejecución

```bash
git clone https://github.com/JstChiguin/PractPruebOral.git
cd PractPruebOral
npm install
npm start
```

Abre `http://localhost:4173`. Los módulos ES necesitan un servidor: abrir `index.html` con doble clic no funciona.

## Uso

La primera vez aparece un recorrido que se puede omitir. Se repite desde **Ayuda → Volver a ver la guía**.

1. En **Mis evaluaciones**, crea una evaluación o agrega los ejemplos ficticios.
2. En el editor, escribe las preguntas y sus respuestas, y elige el idioma de reproducción.
3. Practica en **Modo estudio** y **Memorización**.
4. Compruébalo con **Modo examen** o **Simulación oral**.
5. Revisa **Mi progreso** y exporta un respaldo de vez en cuando.

### Importar desde CSV o texto

CSV separado por coma, punto y coma o tabulación. Solo la columna `pregunta` es obligatoria. Repetir la pregunta en varias filas agrega varias respuestas.

```csv
tema;pregunta;respuesta;pronunciacion;traduccion
Unidad 1;¿Qué es la evaporación?;El paso de líquido a gas.;;
```

Archivo `.txt`:

```
TEMA: Unidad 1
P: ¿Qué es la evaporación?
R: El paso de líquido a gas.
```

Los archivos CSV y de texto se crean en español; el idioma se cambia en el editor. El tamaño máximo es 5 MB.

## Seguridad y privacidad

- Sin cuentas, analítica, publicidad, cookies ni peticiones a terceros.
- CSP restrictiva (`default-src 'none'`, sin código en línea, Trusted Types) y el contenido del usuario se inserta siempre como texto.
- Los archivos importados se validan y nunca reemplazan evaluaciones existentes.
- El micrófono se activa solo al pulsar grabar y tras confirmarlo. Las grabaciones no salen del navegador.
- Las voces en línea vienen desactivadas, porque envían el texto a un servicio externo.
- Las grabaciones se pueden borrar todas desde Configuración.
- «Eliminar todos los datos» borra únicamente la base `PractPruebOral-datos`.

Limitaciones que conviene conocer:

- Los datos no están cifrados y son visibles para quien use el mismo perfil del navegador.
- Borrar los datos de navegación, o la limpieza automática del navegador, puede eliminarlos.
- El respaldo incluye evaluaciones, no progreso ni grabaciones.
- Los sitios publicados bajo un mismo origen comparten almacenamiento. Al cambiar de dominio los datos no se trasladan solos: hay que exportar e importar.
- Las voces disponibles dependen del dispositivo.

## Pruebas

```bash
npm test
npm run test:navegador
npm run test:desplegado -- https://direccion-del-sitio
```

`npm test` cubre la lógica, la seguridad estática y la protección de la firma. `npm run test:navegador` requiere Google Chrome y Microsoft Edge instalados y recorre los flujos, la seguridad, la accesibilidad y el diseño adaptable en ambos. `test:desplegado` ejecuta las mismas pruebas contra un sitio publicado por HTTPS y agrega las de cabeceras, archivos expuestos, terceros y coincidencia con el código local; las que dependen del servidor local se omiten. `npm run build` ejecuta `npm test` antes de construir. `npm run capturas` regenera las imágenes de este documento.

## Integración continua

`.github/workflows/pruebas.yml` ejecuta la compilación, las pruebas en Chrome y Edge y la auditoría de dependencias en cada envío y solicitud de cambios. Usa ejecutores estándar, gratuitos en repositorios públicos, con permisos de solo lectura y acciones fijadas por identificador.

## Despliegue en Cloudflare Pages

Proyecto `practprueboral` conectado a este repositorio. La rama `feature/practica-personalizable` genera vistas previas. La producción todavía no está publicada y sus despliegues automáticos están desactivados.

| Ajuste | Valor |
|---|---|
| Rama de producción | `main` |
| Rama con vista previa | `feature/practica-personalizable` |
| Comando de construcción | `npm run build` |
| Carpeta de salida | `dist` |
| Variable | `NODE_VERSION=24` |
| Web Analytics | Desactivado |

Las cabeceras de seguridad están en `_headers`. `Cache-Control: no-transform` impide que Cloudflare reescriba el correo del pie e inyecte su script. Las direcciones inexistentes responden con `404.html`. El paso desde GitHub Pages está descrito en [la guía de migración](docs/migracion-cloudflare.md).

## Autoría

Desarrollado por **Chiguin** · [chiguin.com](https://chiguin.com) · [contacto@chiguin.com](mailto:contacto@chiguin.com) · [GitHub](https://github.com/JstChiguin)

Este repositorio es público y no incluye una licencia.
