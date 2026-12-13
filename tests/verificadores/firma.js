export function verificarFirma({ html, estilos, codigo, versionConfigurada, versionPaquete }) {
  const problemas = [];
  const textos = [...html.matchAll(/class="firma-texto"[^>]*>([^<]*)</g)];
  if (textos.length !== 1 || textos[0][1] !== 'by Chiguin') problemas.push('texto');
  const contenedor = html.match(/<[a-z]+ id="firma-autor"[^>]*>/)?.[0];
  if (!contenedor || !contenedor.includes('class="watermark"') || /\s(hidden|style|aria-hidden)\b/.test(contenedor)) problemas.push('contenedor');
  const reglas = [...estilos.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([, selectores]) => /watermark|firma-|#version/.test(selectores));
  const principal = reglas.find(([, selectores]) => selectores.trim() === '.watermark')?.[2] ?? '';
  if (!/position:\s*fixed/.test(principal) || !/bottom:\s*\d+px/.test(principal) || !/right:\s*\d+px/.test(principal)) problemas.push('posicion');
  if (!/align-items:\s*center/.test(principal)) problemas.push('centrado');
  for (const [, , cuerpo] of reglas) {
    if (/display:\s*none|visibility:\s*hidden|opacity:\s*0(\.0+)?\s*(;|$)|font-size:\s*0(px|rem|em|%)?\s*(;|$)|[^-]color:\s*transparent/.test(cuerpo)) problemas.push('oculta');
    if (/(^|;|\s)(left|top|transform|translate)\s*:|position:\s*(static|relative|absolute|sticky)/.test(cuerpo)) problemas.push('desplazada');
  }
  if (!/getElementById\('version'\)\.textContent = `v\$\{configuracion\.version\}`/.test(codigo)) problemas.push('version-visible');
  if (versionConfigurada !== versionPaquete) problemas.push('version-distinta');
  return [...new Set(problemas)];
}
