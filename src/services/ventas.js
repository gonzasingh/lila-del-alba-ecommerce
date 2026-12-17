// Ventas desde el panel: confirmar o cancelar pedidos web, registrar ventas en persona, cobrar y
// corregir. Todo lo que toca el stock va en una transacción: se lee el stock actual, se verifica y
// recién ahí se escribe, así dos cambios al mismo tiempo no dejan números equivocados.
import {
  arrayUnion,
  collection,
  doc,
  runTransaction,
  serverTimestamp,
  Timestamp,
  updateDoc,
} from 'firebase/firestore'
import { db, exigirFirebase } from '../firebase/config'
import { cambiosDeStock } from '../utils/ventas'

export class ErrorVisible extends Error {}

// Lee los productos afectados y devuelve la función que escribe el stock nuevo.
// cambios: { idProducto: unidades a descontar (positivo) o a devolver (negativo) }
const prepararStock = async (transaccion, cambios) => {
  const ids = Object.keys(cambios)
  const referencias = ids.map((id) => doc(db, 'products', id))
  const productos = await Promise.all(referencias.map((ref) => transaccion.get(ref)))

  productos.forEach((producto, i) => {
    const cambio = cambios[ids[i]]
    if (!producto.exists()) {
      if (cambio > 0) throw new ErrorVisible('Uno de los productos de la venta ya no existe en el catálogo.')
      return
    }
    const { name, stock } = producto.data()
    if (stock - cambio < 0) {
      throw new ErrorVisible(`No hay stock suficiente de ${name}: quedan ${stock} y la venta necesita ${cambio}.`)
    }
  })

  return () =>
    productos.forEach((producto, i) => {
      if (producto.exists()) {
        transaccion.update(referencias[i], { stock: producto.data().stock - cambios[ids[i]] })
      }
    })
}

const pago = ({ amount, method }, por) => ({ amount: Number(amount), method, at: Date.now(), by: por })

// Pedido web → venta confirmada. Puede registrar el primer cobro en el mismo paso
export const confirmarPedido = async (id, { cobro, por }) => {
  exigirFirebase()
  const cambios = { status: 'confirmada', confirmedAt: serverTimestamp() }
  if (cobro?.amount > 0) cambios.payments = arrayUnion(pago(cobro, por))
  await updateDoc(doc(db, 'orders', id), cambios)
}

// Cancela la venta y devuelve sus unidades al stock
export const cancelarVenta = async (id) => {
  exigirFirebase()
  await runTransaction(db, async (transaccion) => {
    const referencia = doc(db, 'orders', id)
    const venta = await transaccion.get(referencia)
    if (!venta.exists()) throw new ErrorVisible('Esa venta ya no existe.')
    if (venta.data().status === 'cancelada') return

    const escribirStock = await prepararStock(
      transaccion,
      cambiosDeStock(venta.data(), { ...venta.data(), status: 'cancelada' }),
    )
    escribirStock()
    transaccion.update(referencia, { status: 'cancelada', cancelledAt: serverTimestamp() })
  })
}

// Venta en persona (feria, local, mensaje directo): descuenta el stock y queda confirmada
export const registrarVenta = async ({ cliente, items, subtotal, discount, total, cobro, por }) => {
  exigirFirebase()
  const referencia = doc(collection(db, 'orders'))
  const venta = {
    source: 'local',
    status: 'confirmada',
    buyer: { name: cliente || 'Venta en persona' },
    items,
    subtotal,
    discount,
    total,
    payments: cobro?.amount > 0 ? [pago(cobro, por)] : [],
    createdBy: por,
    date: serverTimestamp(),
  }

  await runTransaction(db, async (transaccion) => {
    const escribirStock = await prepararStock(transaccion, cambiosDeStock(null, venta))
    escribirStock()
    transaccion.set(referencia, venta)
  })
  return referencia.id
}

export const agregarCobro = async (id, cobro, por) => {
  exigirFirebase()
  await updateDoc(doc(db, 'orders', id), { payments: arrayUnion(pago(cobro, por)) })
}

// Corrección completa de una venta: cliente, fecha, estado, productos, precios y cobros.
// El stock se ajusta por la diferencia con lo que estaba guardado.
export const actualizarVenta = async (id, { cliente, fecha, status, items, subtotal, discount, total, payments }) => {
  exigirFirebase()
  await runTransaction(db, async (transaccion) => {
    const referencia = doc(db, 'orders', id)
    const guardada = await transaccion.get(referencia)
    if (!guardada.exists()) throw new ErrorVisible('Esa venta ya no existe.')
    const antes = guardada.data()

    const cambios = {
      buyer: { ...(antes.buyer ?? {}), name: cliente || antes.buyer?.name || 'Sin nombre' },
      status,
      items,
      subtotal,
      discount,
      total,
      payments,
      updatedAt: serverTimestamp(),
    }
    if (fecha) cambios.date = Timestamp.fromDate(fecha)

    const escribirStock = await prepararStock(transaccion, cambiosDeStock(antes, { ...antes, ...cambios }))
    escribirStock()
    transaccion.update(referencia, cambios)
  })
}

// Borra la venta y devuelve sus unidades al stock
export const eliminarVenta = async (id) => {
  exigirFirebase()
  await runTransaction(db, async (transaccion) => {
    const referencia = doc(db, 'orders', id)
    const venta = await transaccion.get(referencia)
    if (!venta.exists()) return

    const escribirStock = await prepararStock(
      transaccion,
      cambiosDeStock(venta.data(), { ...venta.data(), status: 'cancelada' }),
    )
    escribirStock()
    transaccion.delete(referencia)
  })
}
