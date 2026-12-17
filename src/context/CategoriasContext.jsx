import { createContext, useContext, useEffect, useState } from 'react'
import { CATEGORIAS } from '../constants/categories'
import { escucharCategorias } from '../services/categorias'

// eslint-disable-next-line react-refresh/only-export-components
export const CategoriasContext = createContext(null)

// eslint-disable-next-line react-refresh/only-export-components
export function useCategorias() {
  const context = useContext(CategoriasContext)

  if (context === null) {
    throw new Error('useCategorias debe usarse dentro de un CategoriasProvider')
  }

  return context
}

// Valor del contexto:
//   categorias     [{ id, nombre }] en el orden del menú
//   cargando       true hasta saber si hay categorías guardadas en Firestore
//   guardadas      true si vienen de Firestore (false: son las de constants/categories.js)
//   nombreDe(id)   nombre para mostrar de una categoría
export function CategoriasProvider({ children }) {
  const [estado, setEstado] = useState({ lista: CATEGORIAS, cargando: true, guardadas: false })

  useEffect(
    () =>
      escucharCategorias((lista) =>
        setEstado({ lista: lista ?? CATEGORIAS, cargando: false, guardadas: lista !== null }),
      ),
    [],
  )

  const nombreDe = (id) => estado.lista.find((categoria) => categoria.id === id)?.nombre ?? id

  return (
    <CategoriasContext.Provider
      value={{
        categorias: estado.lista,
        cargando: estado.cargando,
        guardadas: estado.guardadas,
        nombreDe,
      }}
    >
      {children}
    </CategoriasContext.Provider>
  )
}
