import { useEffect, useState } from 'react'
import { collection, doc, onSnapshot } from 'firebase/firestore'
import { db } from '../firebase/config'

const SIN_FIREBASE = Object.assign(new Error('Firebase no está configurado'), {
  code: 'app/firebase-no-configurado',
})

// Lectura en tiempo real de una colección: cada cambio en Firestore se ve al instante.
// Las fechas del servidor que todavía no llegaron se muestran con una estimación.
export function useColeccion(nombre) {
  const [estado, setEstado] = useState({ datos: [], cargando: true, error: null })

  useEffect(() => {
    if (!db) {
      setEstado({ datos: [], cargando: false, error: SIN_FIREBASE })
      return undefined
    }

    return onSnapshot(
      collection(db, nombre),
      (respuesta) =>
        setEstado({
          datos: respuesta.docs.map((documento) => ({
            ...documento.data({ serverTimestamps: 'estimate' }),
            id: documento.id,
          })),
          cargando: false,
          error: null,
        }),
      (error) => setEstado({ datos: [], cargando: false, error }),
    )
  }, [nombre])

  return estado
}

export function useDocumento(coleccion, id) {
  const [estado, setEstado] = useState({ datos: null, cargando: true, error: null })

  useEffect(() => {
    if (!db) {
      setEstado({ datos: null, cargando: false, error: SIN_FIREBASE })
      return undefined
    }

    return onSnapshot(
      doc(db, coleccion, id),
      (respuesta) =>
        setEstado({ datos: respuesta.exists() ? respuesta.data() : null, cargando: false, error: null }),
      (error) => setEstado({ datos: null, cargando: false, error }),
    )
  }, [coleccion, id])

  return estado
}
