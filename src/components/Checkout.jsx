import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import Cargando from './Cargando'
import CheckoutForm from './CheckoutForm'
import ResumenCompra from './ResumenCompra'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { BaseAjenaError, crearOrden, SinStockError } from '../services/orders'
import { obtenerDatosEnvio } from '../services/users'
import { obtenerWhatsapp } from '../services/tienda'
import { WHATSAPP_POR_DEFECTO } from '../constants/admin'
import { formatearPrecio } from '../utils/formatearPrecio'
import { mensajePedido, urlWhatsapp } from '../utils/whatsapp'
import ilustracionGracias from '../assets/gracias-por-tu-compra.svg'
import './Checkout.css'

// Mensaje por cada motivo por el que puede fallar la generacion d orden
const mensajeErrorOrden = (error) => {
  if (error instanceof SinStockError) {
    const detalle = error.faltantes.map((f) => `${f.name} (quedan ${f.disponible})`).join(', ')
    return `No hay stock suficiente de ${detalle}.`
  }
  if (error instanceof BaseAjenaError) {
    return 'La compra online todavía no está disponible con esta base de datos.'
  }
  if (error.code === 'permission-denied') {
    return 'No tenés permiso para generar la orden. Cerrá sesión, volvé a ingresar e intentá de nuevo.'
  }
  if (error.code === 'unavailable') {
    return 'No pudimos conectarnos. Revisá tu conexión e intentá de nuevo.'
  }
  if (error.code === 'app/firebase-no-configurado') {
    return 'La compra online todavía no está disponible: falta configurar Firebase.'
  }
  return 'No pudimos generar la orden. Intentá de nuevo en unos minutos.'
}

// Checkout (ruta /checkout, protegida por ProtectedRoute): muestra la compra, pide los datos de
// entrega y, al confirmar, guarda la orden en Firestore. Después muestra el id de la orden y abre
// WhatsApp con el pedido, para coordinar el pago y la entrega.
function Checkout() {
  const { user } = useAuth()
  const { lines, subtotal, discount, totalPrice, clear } = useCart()

  const [enviando, setEnviando] = useState(false)
  const [errorOrden, setErrorOrden] = useState('')
  const [orden, setOrden] = useState(null) // { id, total, whatsapp } cuando la compra se completó
  // Número que recibe los pedidos (se lee antes, para abrir WhatsApp apenas se guarda la orden)
  const [numeroWhatsapp, setNumeroWhatsapp] = useState(WHATSAPP_POR_DEFECTO)
  // Datos de envío que el usuario guardó en su cuenta (para completar el formulario)
  const [datosGuardados, setDatosGuardados] = useState(null)
  const [cargandoDatos, setCargandoDatos] = useState(true)

  useEffect(() => {
    let activo = true // evita actualizar el estado si se sale de la página antes de que llegue la respuesta

    obtenerDatosEnvio(user.uid)
      .then((datos) => {
        if (activo) setDatosGuardados(datos)
      })
      .catch(() => {
        // No es grave: si no se pueden leer, el usuario simplemente completa el formulario a mano
      })
      .finally(() => {
        if (activo) setCargandoDatos(false)
      })

    obtenerWhatsapp().then((numero) => {
      if (activo) setNumeroWhatsapp(numero)
    })

    return () => {
      activo = false
    }
  }, [user.uid])

  const confirmarCompra = async (comprador) => {
    setErrorOrden('')

    // Se verifica de nuevo lo necesario antes de crear la orden (los datos del formulario
    // ya los validó CheckoutForm)
    if (!user) {
      setErrorOrden('Tu sesión se cerró. Iniciá sesión para finalizar la compra.')
      return
    }
    if (lines.length === 0) {
      setErrorOrden('Tu carrito está vacío.')
      return
    }

    setEnviando(true)
    try {
      const id = await crearOrden({
        usuario: user,
        comprador,
        lineas: lines,
        subtotal,
        descuento: discount,
        total: totalPrice,
      })
      const whatsapp = urlWhatsapp(
        numeroWhatsapp,
        mensajePedido({
          id,
          email: user.email,
          comprador,
          lineas: lines,
          subtotal,
          descuento: discount,
          total: totalPrice,
        }),
      )
      // El carrito se vacía solo después de que la orden se creó correctamente
      setOrden({ id, total: totalPrice, whatsapp })
      clear()
      // Si el navegador bloquea la ventana nueva, en la confirmación queda el botón para abrirlo
      window.open(whatsapp, '_blank', 'noopener')
    } catch (error) {
      console.error('No se pudo generar la orden:', error)
      setErrorOrden(mensajeErrorOrden(error))
    } finally {
      setEnviando(false)
    }
  }

  // Compra confirmada: se muestra el id de la orden (el carrito ya quedó vacío,
  // por eso este caso va antes que el del carrito vacío)
  if (orden) {
    return (
      <main className="cart cart--vacio">
        <img className="cart__ilustracion cart__ilustracion--gracias" src={ilustracionGracias} alt="" />
        <h1 className="cart__titulo">¡Gracias por tu compra!</h1>
        <div className="cart__orden" role="status">
          <p>Tu compra fue registrada. Tu número de orden es</p>
          <p className="cart__orden-id">{orden.id}</p>
          <p>Total: {formatearPrecio(orden.total)}</p>
        </div>
        <p className="cart__mensaje">
          Te abrimos WhatsApp con el detalle del pedido y tus datos de entrega. Tocá <strong>Enviar</strong> para
          que lo recibamos y coordinemos el pago y el envío. Si no se abrió, usá este botón:
        </p>
        <div className="cart__acciones-final">
          <a
            className="cart__boton cart__boton--principal cart__boton--whatsapp"
            href={orden.whatsapp}
            target="_blank"
            rel="noopener noreferrer"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 3.2a8.8 8.8 0 0 0-7.6 13.2L3.2 20.8l4.5-1.2A8.8 8.8 0 1 0 12 3.2Z" />
              <path d="M9 8.4c.2-.4.4-.4.7-.4h.5c.2 0 .4 0 .5.4l.7 1.6c.1.2 0 .4-.1.6l-.5.6c-.1.1-.2.3 0 .5.4.7 1 1.3 1.6 1.7.4.3.8.5 1.2.6.2.1.4 0 .5-.1l.6-.7c.2-.2.4-.2.6-.1l1.5.7c.2.1.3.3.3.5 0 .5-.2 1.2-.7 1.5-.5.4-1.3.6-2.2.3a9 9 0 0 1-5.4-4.8c-.4-1-.4-1.9.2-2.8Z" />
            </svg>
            Enviar pedido por WhatsApp
            <span className="sr-only"> (se abre en una pestaña nueva)</span>
          </a>
          <Link className="cart__boton cart__boton--secundario" to="/">
            Seguir comprando
          </Link>
        </div>
      </main>
    )
  }

  // Sin productos no se puede generar una orden: se lo manda al carrito, que ofrece volver al catálogo
  if (lines.length === 0) return <Navigate to="/cart" replace />

  return (
    <main className="cart">
      <h1 className="cart__titulo">Finalizar compra</h1>

      <div className="cart__contenido">
        <div>
          <section className="checkout-page__bloque" aria-labelledby="checkout-productos">
            <h2 className="checkout-page__subtitulo" id="checkout-productos">
              Tu pedido
            </h2>
            <ul className="checkout-page__lista">
              {lines.map((linea) => (
                <li key={linea.lineId} className="checkout-page__linea">
                  <img className="checkout-page__imagen" src={linea.img} alt="" />
                  <div>
                    <p className="checkout-page__nombre">{linea.name}</p>
                    {linea.selection.map((eleccion) => (
                      <p key={eleccion.label} className="checkout-page__detalle">
                        {eleccion.label}: {eleccion.value}
                      </p>
                    ))}
                    <p className="checkout-page__detalle">
                      {linea.quantity} × {formatearPrecio(linea.price)}
                    </p>
                  </div>
                  <strong className="checkout-page__subtotal">{formatearPrecio(linea.subtotal)}</strong>
                </li>
              ))}
            </ul>
          </section>

          <section className="checkout-page__bloque">
            {cargandoDatos ? (
              <Cargando mensaje="Cargando tus datos..." />
            ) : (
              <CheckoutForm
                datosIniciales={datosGuardados}
                email={user.email}
                onSubmit={confirmarCompra}
                enviando={enviando}
                error={errorOrden}
              />
            )}
          </section>
        </div>

        <aside className="cart__resumen" aria-label="Resumen de la compra">
          <ResumenCompra />
          <Link className="cart__seguir" to="/cart">
            Volver al carrito
          </Link>
        </aside>
      </div>
    </main>
  )
}

export default Checkout
