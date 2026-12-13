const esquema = {
  evaluaciones: { clave: 'id', indices: [] },
  progreso: { clave: 'clave', indices: ['evaluacionId'] },
  sesiones: { clave: 'id', indices: ['evaluacionId'] },
  grabaciones: { clave: 'id', indices: ['evaluacionId', 'preguntaClave'] },
  ajustes: { clave: 'clave', indices: [] }
};

const esperar = solicitud => new Promise((resolver, rechazar) => {
  solicitud.onsuccess = () => resolver(solicitud.result);
  solicitud.onerror = () => rechazar(solicitud.error);
});

export async function abrirAlmacen(nombre, { alCerrarPorOtraPestana } = {}) {
  const solicitud = indexedDB.open(nombre, 1);
  solicitud.onupgradeneeded = () => {
    for (const [almacen, { clave, indices }] of Object.entries(esquema)) {
      const tabla = solicitud.result.createObjectStore(almacen, { keyPath: clave });
      for (const indice of indices) tabla.createIndex(indice, indice);
    }
  };
  const base = await esperar(solicitud);
  base.onversionchange = () => {
    base.close();
    alCerrarPorOtraPestana?.();
  };

  function transaccion(tablas, modo, operar) {
    return new Promise((resolver, rechazar) => {
      const actual = base.transaction(tablas, modo);
      let resultado;
      let fallo = null;
      actual.oncomplete = () => resolver(resultado);
      actual.onabort = () => rechazar(fallo ?? actual.error ?? new Error('Transacción cancelada'));
      const cancelar = error => {
        fallo = error;
        actual.abort();
      };
      try {
        operar(nombreTabla => actual.objectStore(nombreTabla), valor => { resultado = valor; }, cancelar);
      } catch (error) {
        cancelar(error);
      }
    });
  }

  return {
    transaccion,
    obtener: (tabla, clave) => transaccion([tabla], 'readonly', (abrir, entregar) => {
      abrir(tabla).get(clave).onsuccess = evento => entregar(evento.target.result);
    }),
    listar: (tabla, indice, valor) => transaccion([tabla], 'readonly', (abrir, entregar) => {
      const origen = indice ? abrir(tabla).index(indice) : abrir(tabla);
      origen.getAll(valor).onsuccess = evento => entregar(evento.target.result);
    }),
    contar: tabla => transaccion([tabla], 'readonly', (abrir, entregar) => {
      abrir(tabla).count().onsuccess = evento => entregar(evento.target.result);
    }),
    guardar: (tabla, registro) => transaccion([tabla], 'readwrite', abrir => { abrir(tabla).put(registro); }),
    eliminar: (tabla, clave) => transaccion([tabla], 'readwrite', abrir => { abrir(tabla).delete(clave); }),
    cerrar: () => base.close()
  };
}

export function borrarBase(nombre) {
  return new Promise((resolver, rechazar) => {
    const solicitud = indexedDB.deleteDatabase(nombre);
    solicitud.onsuccess = () => resolver();
    solicitud.onerror = () => rechazar(solicitud.error);
    solicitud.onblocked = () => rechazar(new Error('Cierra las otras pestañas de la aplicación e inténtalo de nuevo'));
  });
}
