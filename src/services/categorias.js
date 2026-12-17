// Categorías del menú, guardadas en un solo documento (config/categorias) para que el orden
// y los cambios se escriban juntos. Si el documento no existe se usan las de constants/categories.js.
import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore'
import { db, exigirFirebase } from '../firebase/config'

const referencia = () => doc(db, 'config', 'categorias')

const esCategoria = (c) =>
  c && typeof c.id === 'string' && /^[a-z0-9-]+$/.test(c.id) && typeof c.nombre === 'string' && c.nombre.trim()

const normalizar = (datos) =>
  Array.isArray(datos?.lista)
    ? datos.lista.filter(esCategoria).map(({ id, nombre }) => ({ id, nombre: nombre.trim() }))
    : null

// Avisa la lista cada vez que cambia. null: no hay categorías guardadas (o no se pudieron leer)
export const escucharCategorias = (alCambiar) => {
  if (!db) {
    alCambiar(null)
    return () => {}
  }
  return onSnapshot(
    referencia(),
    (documento) => alCambiar(documento.exists() ? normalizar(documento.data()) : null),
    () => alCambiar(null),
  )
}

const aDocumento = (lista) => ({
  lista: lista.map(({ id, nombre }) => ({ id, nombre: nombre.trim() })),
  updatedAt: serverTimestamp(),
})

export const guardarCategorias = async (lista) => {
  exigirFirebase()
  await setDoc(referencia(), aDocumento(lista))
}

// Quita la categoría. Si tiene productos, primero los pasa a la categoría `destino`
export const eliminarCategoria = async (lista, id, destino) => {
  exigirFirebase()
  const lote = writeBatch(db)

  if (destino) {
    const productos = await getDocs(query(collection(db, 'products'), where('category', '==', id)))
    productos.forEach((producto) => lote.update(producto.ref, { category: destino }))
  }

  lote.set(referencia(), aDocumento(lista.filter((categoria) => categoria.id !== id)))
  await lote.commit()
}

// "Velas & difusores" → "velas-difusores". El id va en la URL (/category/velas-difusores) y no cambia al renombrar
export const crearIdCategoria = (nombre, existentes) => {
  const base =
    nombre
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'categoria'

  let id = base
  for (let n = 2; existentes.some((c) => c.id === id); n += 1) id = `${base}-${n}`
  return id
}
