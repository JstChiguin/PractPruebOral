export const grabacionDisponible = () => Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);

export async function iniciarGrabacion({ maximoSegundos = 300 } = {}) {
  const flujo = await navigator.mediaDevices.getUserMedia({ audio: true });
  const apagar = () => flujo.getTracks().forEach(pista => pista.stop());
  let grabadora;
  try {
    grabadora = new MediaRecorder(flujo);
  } catch (error) {
    apagar();
    throw error;
  }
  const trozos = [];
  const terminada = new Promise(resolver => {
    grabadora.ondataavailable = evento => { if (evento.data.size) trozos.push(evento.data); };
    grabadora.onstop = () => {
      apagar();
      resolver(new Blob(trozos, { type: grabadora.mimeType }));
    };
  });
  grabadora.start();
  const limite = window.setTimeout(() => detener(), maximoSegundos * 1000);

  function detener() {
    window.clearTimeout(limite);
    if (grabadora.state !== 'inactive') grabadora.stop();
    return terminada;
  }

  return { detener };
}
