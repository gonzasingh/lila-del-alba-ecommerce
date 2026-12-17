import { formatearPrecio } from './formatearPrecio'

// Mensaje con el pedido completo para que la clienta lo envíe por WhatsApp y se coordine el pago y la entrega
export const mensajePedido = ({ id, email, comprador, lineas, subtotal, descuento, total }) => {
  const unidades = lineas.reduce((suma, linea) => suma + linea.quantity, 0)

  const productos = lineas.map((linea) => {
    const elecciones = linea.selection.map((e) => `${e.label}: ${e.value}`).join(', ')
    return `• ${linea.quantity} × ${linea.name}${elecciones ? ` (${elecciones})` : ''} — ${formatearPrecio(linea.subtotal)}`
  })

  return [
    '¡Hola, Lila del Alba! Quiero confirmar mi pedido:',
    '',
    `*Pedido:* ${id}`,
    '',
    '*Productos*',
    ...productos,
    '',
    `*Unidades:* ${unidades}`,
    ...(descuento > 0
      ? [`*Subtotal:* ${formatearPrecio(subtotal)}`, `*Descuento pack x10:* − ${formatearPrecio(descuento)}`]
      : []),
    `*Total:* ${formatearPrecio(total)}`,
    '',
    '*Datos de entrega*',
    `Nombre: ${comprador.name}`,
    `Teléfono: ${comprador.phone}`,
    `Dirección: ${comprador.address}`,
    `Ciudad: ${comprador.city}`,
    ...(comprador.notes ? [`Notas: ${comprador.notes}`] : []),
    `Email: ${email}`,
  ].join('\n')
}

export const urlWhatsapp = (numero, mensaje = '') =>
  `https://wa.me/${numero}${mensaje ? `?text=${encodeURIComponent(mensaje)}` : ''}`

// "+54 9 381 568-6010" → "5493815686010"
export const limpiarNumero = (texto) => String(texto ?? '').replace(/\D/g, '')

export const esNumeroWhatsapp = (numero) => /^\d{10,15}$/.test(numero)
