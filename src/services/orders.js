// Órdenes de compra en Firestore.
// La orden se guarda en la colección "orders", asociada al usuario autenticado, y en el MISMO lote
// se descuenta el stock de los productos comprados: o se hacen las dos cosas o ninguna.
import { collection, doc, getDoc, increment, serverTimestamp, writeBatch } from 'firebase/firestore'
import { db, exigirFirebase } from '../firebase/config'

// Error propio para avisar qué productos ya no tienen stock suficiente
export class SinStockError extends Error {
  constructor(faltantes) {
    super('No hay stock suficiente')
    this.name = 'SinStockError'
    this.faltantes = faltantes // [{ name, disponible }]
  }
}

// La base es la de otra aplicación (por ejemplo, la del sitio ya publicado): no se escribe en ella
export class BaseAjenaError extends Error {
  constructor() {
    super('La base de datos tiene el formato de otra aplicación')
    this.name = 'BaseAjenaError'
  }
}

// Unidades pedidas de cada producto, sumando sus variedades
const unidadesPorProducto = (lineas) =>
  lineas.reduce(
    (acumulado, linea) => ({
      ...acumulado,
      [linea.id]: (acumulado[linea.id] ?? 0) + linea.quantity,
    }),
    {},
  )

// Datos de la orden. Firestore no acepta valores "undefined": lo que puede faltar va como null
export const armarOrden = ({ usuario, comprador, lineas, subtotal, descuento, total }) => ({
  // Usuario autenticado que hizo la compra (las reglas de Firestore exigen que coincida con la sesión)
  userId: usuario.uid,
  userEmail: usuario.email,
  buyer: {
    name: comprador.name,
    phone: comprador.phone,
    address: comprador.address,
    city: comprador.city,
    notes: comprador.notes,
  },
  items: lineas.map((linea) => ({
    id: linea.id,
    name: linea.name,
    selection: linea.selection,
    quantity: linea.quantity,
    price: linea.price,
    priceX10: linea.priceX10 ?? null,
    packUnits: linea.unidadesPack,
    subtotal: linea.subtotal,
  })),
  subtotal,
  discount: descuento,
  total,
  status: 'generada',
})

// Antes de crear la orden se revisa que cada producto tenga stock para lo que se pidió
const verificarStock = async (pedido, lineas) => {
  const ids = Object.keys(pedido)
  const productos = await Promise.all(ids.map((id) => getDoc(doc(db, 'products', id))))

  // Protección: solo se compra sobre productos cargados por este proyecto (npm run seed y el panel
  // los guardan con el campo "img", aunque esté vacío). Si no, se corta acá, antes de escribir nada.
  if (productos.some((p) => p.exists() && p.data().img === undefined)) throw new BaseAjenaError()

  const faltantes = ids.flatMap((id, i) => {
    const disponible = productos[i].exists() ? productos[i].data().stock : 0
    if (disponible >= pedido[id]) return []
    return [{ name: lineas.find((linea) => linea.id === id).name, disponible }]
  })
  if (faltantes.length > 0) throw new SinStockError(faltantes)
}

// Crea la orden, descuenta el stock y devuelve el id. Si algo falla lanza el error (el carrito NO se toca acá)
export const crearOrden = async (datos) => {
  exigirFirebase()

  const pedido = unidadesPorProducto(datos.lineas)
  await verificarStock(pedido, datos.lineas)

  const referencia = doc(collection(db, 'orders'))
  const lote = writeBatch(db)
  lote.set(referencia, { ...armarOrden(datos), date: serverTimestamp() })
  Object.entries(pedido).forEach(([id, unidades]) => {
    lote.update(doc(db, 'products', id), { stock: increment(-unidades) })
  })

  try {
    await lote.commit()
  } catch (error) {
    // Las reglas rechazan el lote si el stock quedaría negativo (alguien compró lo mismo un instante antes)
    if (error.code === 'permission-denied') await verificarStock(pedido, datos.lineas)
    throw error
  }

  return referencia.id
}
