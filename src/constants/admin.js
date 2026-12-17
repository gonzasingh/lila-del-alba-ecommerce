// Cuenta que administra la tienda. Tiene que coincidir con la de firestore.rules.
export const ADMIN_EMAIL = 'eliana.monteros.8141@gmail.com'

export const esAdmin = (usuario) => usuario?.email?.toLowerCase() === ADMIN_EMAIL

// Número que recibe los pedidos: código de país, sin "+" ni espacios.
// Se puede cambiar desde el panel (Ventas); este es el valor por defecto.
export const WHATSAPP_POR_DEFECTO = '543815686010'

export const MEDIOS_DE_PAGO = {
  efectivo: 'Efectivo',
  cuenta: 'Cuenta (transferencia o tarjeta)',
}

export const DESTINOS_EGRESO = {
  reinversion: 'Reinversión',
  gastos: 'Gastos del negocio',
  retiro: 'Retiro personal',
}

export const ESTADOS_VENTA = {
  generada: 'Por confirmar',
  confirmada: 'Confirmada',
  cancelada: 'Cancelada',
}

export const STOCK_BAJO = 5
export const MAX_CATEGORIAS = 10
export const MAX_BANNERS = 10

// Secciones del panel, en el orden del menú
export const SECCIONES_PANEL = [
  { id: 'ventas', nombre: 'Ventas' },
  { id: 'stock', nombre: 'Stock' },
  { id: 'caja', nombre: 'Caja' },
  { id: 'banners', nombre: 'Banners' },
  { id: 'categorias', nombre: 'Categorías' },
]
