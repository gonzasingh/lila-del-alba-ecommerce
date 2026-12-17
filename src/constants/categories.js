// Categorías con las que arranca la tienda (según la lista de precios de la marca).
// Desde el panel se pueden agregar, renombrar, ordenar y eliminar: quedan guardadas en
// Firestore (config/categorias) y esta lista solo se usa mientras ese documento no exista.
// Cada producto guarda en `category` el id de una categoría.
export const CATEGORIAS = [
  { id: 'jabones', nombre: 'Jabones' },
  { id: 'cremas', nombre: 'Cremas' },
  { id: 'aceites', nombre: 'Aceites' },
  { id: 'serum', nombre: 'Sérum' },
  { id: 'balsamo', nombre: 'Bálsamo' },
  { id: 'ducha', nombre: 'Ducha' },
  { id: 'hogar', nombre: 'Hogar' },
]
