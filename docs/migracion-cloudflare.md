# Migración de GitHub Pages a Cloudflare Pages

## Punto de partida

| Sitio | Dirección | Contenido |
|---|---|---|
| GitHub Pages | `https://jstchiguin.github.io/PractPruebOral/` | Versión 2.2.0, desde la rama `main` |
| Cloudflare, vista previa | `https://feature-practica-personaliza.practprueboral.pages.dev` | Versión 3.0.0 |
| Cloudflare, producción | `https://practprueboral.pages.dev` | Sin publicar |
| Dominio definitivo | `https://practica.chiguin.com` | Sin configurar |

GitHub Pages publica `main`. Si la 3.0.0 llega a `main` sin preparación, la versión anterior deja de estar disponible. La versión 2.2.0 no guarda datos en el navegador, así que no hay datos que traspasar.

El plan está aprobado, pero cada paso requiere autorización antes de ejecutarse.

## 1. Comprobar la vista previa

```
npm ci
npm run build
npm run test:navegador
npm run test:desplegado -- https://feature-practica-personaliza.practprueboral.pages.dev
```

`test:desplegado` exige que el código local sea el mismo que se desplegó.

## 2. Dominio definitivo

Será `https://practica.chiguin.com`, agregado en **Custom domains** del proyecto. Modifica registros DNS y se configura después de comprobar la producción.

## 3. Conservar la versión anterior

1. Crear la rama `legado/2.2.0` en el commit publicado de `main`.
2. En GitHub, **Settings → Pages**, cambiar la rama de publicación a `legado/2.2.0`, carpeta raíz.
3. Confirmar que la dirección de GitHub Pages muestra el mismo contenido que antes.

No continuar si el paso 3 falla: basta volver a elegir `main`.

## 4. Publicar en Cloudflare

1. En Cloudflare, **Settings → Build → Branch control**, activar los despliegues automáticos de producción.
2. Avanzar `develop` hasta la rama de la versión 3.0.0 y `main` hasta `develop`, sin commits de fusión y desde el equipo local, para conservar la identidad de los commits.
3. Esperar a GitHub Actions y a Cloudflare.

## 5. Verificar producción

```
npm run test:desplegado -- https://practprueboral.pages.dev
```

Además, revisar en un celular real, probar audio y micrófono y confirmar que Web Analytics siga desactivado.

Si algo falla, GitHub Pages sigue entregando la versión anterior. En Cloudflare se corrige en una rama y se vuelve a publicar, o se restaura un despliegue previo cuando exista.

## 6. Dominio definitivo

Agregar `practica.chiguin.com`, esperar el certificado y repetir el paso 5 con `https://practica.chiguin.com`. Los datos guardados en `pages.dev` no aparecen en el nuevo dominio: se trasladan exportando e importando.

## 7. Cierre

Con el sitio nuevo verificado en su dominio definitivo y con autorización expresa:

- Actualizar el enlace del repositorio y el README.
- Decidir si GitHub Pages se desactiva o redirige.
- Crear la etiqueta y el release de la 3.0.0.
