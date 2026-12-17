import { createContext, useContext, useMemo } from 'react'
import { useColeccion, useDocumento } from '../hooks/useFirestore'
import { adaptarProducto } from '../services/products'
import { numeroWhatsapp } from '../services/tienda'
import { aFecha } from '../utils/fechas'

export const DatosPanelContext = createContext(null)
export const useDatos = () => useContext(DatosPanelContext)

const porFechaDescendente = (a, b) => (b.fecha?.getTime() ?? 0) - (a.fecha?.getTime() ?? 0)

// Todo lo que el panel lee, en tiempo real: un cambio hecho desde otro celular se ve al instante
export function useDatosPanel() {
  const productos = useColeccion('products')
  const costos = useColeccion('costs')
  const ventas = useColeccion('orders')
  const movimientos = useColeccion('movements')
  const caja = useDocumento('config', 'caja')
  const tienda = useDocumento('config', 'tienda')

  return useMemo(() => {
    const costoDe = Object.fromEntries(costos.datos.map((c) => [c.id, Number(c.cost) || 0]))

    return {
      productos: productos.datos
        .map((datos) => ({
          ...adaptarProducto(datos.id, datos),
          fotoPropia: typeof datos.img === 'string' && datos.img !== '',
          cost: costoDe[datos.id] ?? 0,
        }))
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
      ventas: ventas.datos.map((v) => ({ ...v, fecha: aFecha(v.date) })).sort(porFechaDescendente),
      movimientos: movimientos.datos
        .map((m) => ({ ...m, fecha: aFecha(m.date) }))
        .sort(porFechaDescendente),
      caja: {
        inicial: { efectivo: 0, cuenta: 0, ...caja.datos?.initial },
        real: { efectivo: null, cuenta: null, ...caja.datos?.counted },
      },
      whatsapp: numeroWhatsapp(tienda.datos),
      cargando:
        productos.cargando || costos.cargando || ventas.cargando || movimientos.cargando || caja.cargando,
      error: productos.error || costos.error || ventas.error || movimientos.error || caja.error,
    }
  }, [productos, costos, ventas, movimientos, caja, tienda])
}
