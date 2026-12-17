// Altas, cambios y bajas de productos desde el panel. El costo va aparte (colección "costs"),
// porque los productos los puede leer cualquiera y el costo solo la administradora.
import { doc, increment, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore'
import { db, exigirFirebase } from '../firebase/config'

const numero = (valor) => Math.max(0, Math.round(Number(valor) || 0))

// Los productos de la tienda tienen ids numéricos ("1", "2"...): el nuevo es el siguiente
const siguienteId = (productos) =>
  String(productos.reduce((maximo, p) => Math.max(maximo, Number(p.id) || 0), 0) + 1)

export const crearProducto = async (datos, costo, productos) => {
  exigirFirebase()
  const id = siguienteId(productos)
  const lote = writeBatch(db)
  lote.set(doc(db, 'products', id), { ...datos, order: Number(id), createdAt: serverTimestamp() })
  lote.set(doc(db, 'costs', id), { cost: numero(costo) })
  await lote.commit()
  return id
}

export const actualizarProducto = async (id, cambios) => {
  exigirFirebase()
  await updateDoc(doc(db, 'products', id), { ...cambios, updatedAt: serverTimestamp() })
}

export const guardarCosto = async (id, costo) => {
  exigirFirebase()
  await setDoc(doc(db, 'costs', id), { cost: numero(costo) })
}

export const sumarStock = async (id, unidades) => {
  exigirFirebase()
  await updateDoc(doc(db, 'products', id), { stock: increment(unidades) })
}

export const eliminarProducto = async (id) => {
  exigirFirebase()
  const lote = writeBatch(db)
  lote.delete(doc(db, 'products', id))
  lote.delete(doc(db, 'costs', id))
  await lote.commit()
}
