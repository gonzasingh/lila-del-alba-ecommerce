// Caja del negocio: movimientos que no son ventas (egresos, aportes) y los saldos de config/caja.
// Los cobros de las ventas no se repiten acá: se leen de cada venta (ver utils/ventas.js).
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore'
import { db, exigirFirebase } from '../firebase/config'

const limpiar = ({ type, amount, method, category, note }) => ({
  type,
  amount: Number(amount),
  method,
  category: type === 'egreso' ? category : 'ingreso',
  note: note.trim(),
})

export const agregarMovimiento = async (movimiento, por) => {
  exigirFirebase()
  await addDoc(collection(db, 'movements'), { ...limpiar(movimiento), by: por, date: serverTimestamp() })
}

export const actualizarMovimiento = async (id, movimiento, fecha) => {
  exigirFirebase()
  const cambios = { ...limpiar(movimiento), updatedAt: serverTimestamp() }
  if (fecha) cambios.date = Timestamp.fromDate(fecha)
  await updateDoc(doc(db, 'movements', id), cambios)
}

export const eliminarMovimiento = async (id) => {
  exigirFirebase()
  await deleteDoc(doc(db, 'movements', id))
}

// cambios: { initial: { efectivo, cuenta } } o { counted: { efectivo } }...
export const guardarSaldos = async (cambios) => {
  exigirFirebase()
  await setDoc(doc(db, 'config', 'caja'), { ...cambios, updatedAt: serverTimestamp() }, { merge: true })
}
