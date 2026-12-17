/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react'
import { ErrorVisible } from '../services/ventas'

// ---------- Íconos (trazo de 2 px, igual que los del Navbar y el banner) ----------
const TRAZOS = {
  lapiz: 'M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4',
  papelera: 'M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3',
  mas: 'M12 5v14M5 12h14',
  menos: 'M5 12h14',
  arriba: 'M12 19V5M6 11l6-6 6 6',
  abajo: 'M12 5v14M6 13l6 6 6-6',
  flecha: 'M5 12h14M13 6l6 6-6 6',
  cerrar: 'M6 6l12 12M18 6 6 18',
  externo: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
  foto: 'M4 7h3l2-3h6l2 3h3v13H4V7ZM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  chat: 'M12 3.2a8.8 8.8 0 0 0-7.6 13.2L3.2 20.8l4.5-1.2A8.8 8.8 0 1 0 12 3.2Z',
}

export function Icono({ nombre, className = 'icono' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={TRAZOS[nombre]} />
    </svg>
  )
}

// ---------- Campo: etiqueta + control + ayuda ----------
export function Campo({ etiqueta, ayuda, className = '', children }) {
  return (
    <label className={`campo ${className}`}>
      <span className="campo__etiqueta">{etiqueta}</span>
      {children}
      {ayuda && <span className="campo__ayuda">{ayuda}</span>}
    </label>
  )
}

// ---------- Etiqueta de estado: punto + texto (el color nunca es la única pista) ----------
export function Etiqueta({ tono, children }) {
  return (
    <span className={`etiqueta etiqueta--${tono}`}>
      <span className="etiqueta__punto" aria-hidden="true" />
      {children}
    </span>
  )
}

export const ESTADOS_COBRO = {
  generada: ['generada', 'Por confirmar'],
  pagada: ['ok', 'Pagada'],
  parcial: ['parcial', 'Pago parcial'],
  debe: ['error', 'Sin cobrar'],
  cancelada: ['apagado', 'Cancelada'],
}

// ---------- Cifras del encabezado de cada sección ----------
export function Cifras({ items }) {
  return (
    <dl className="cifras">
      {items.map((item) => (
        <div key={item.rotulo} className={item.tono ? `cifra cifra--${item.tono}` : 'cifra'}>
          <dt className="cifra__rotulo">{item.rotulo}</dt>
          <dd className="cifra__valor">{item.valor}</dd>
          {item.detalle && <dd className="cifra__detalle">{item.detalle}</dd>}
        </div>
      ))}
    </dl>
  )
}

// ---------- Efecto de un cambio: cómo quedan el stock o la caja ANTES de guardar ----------
// filas: [{ etiqueta, antes, despues }] (ya formateados). Solo se muestran las que cambian.
export function Efecto({ titulo = 'Así queda', filas }) {
  const cambian = filas.filter((fila) => fila.antes !== fila.despues)
  if (cambian.length === 0) return null

  return (
    <div className="efecto" aria-live="polite">
      <p className="efecto__titulo">{titulo}</p>
      <ul className="efecto__lista">
        {cambian.map((fila) => (
          <li key={fila.etiqueta}>
            <span className="efecto__etiqueta">{fila.etiqueta}</span>
            <span className="efecto__valores">
              <span className="efecto__antes">{fila.antes}</span>
              <Icono nombre="flecha" className="efecto__flecha" />
              <b>{fila.despues}</b>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

// ---------- Acciones contra Firestore: estado de "guardando" y mensaje de error claro ----------
export const mensajeError = (error) => {
  if (error instanceof ErrorVisible) return error.message
  if (error?.code === 'permission-denied') {
    return 'Firestore rechazó el cambio. Revisá que las reglas de firestore.rules estén publicadas y que hayas ingresado con la cuenta de administradora.'
  }
  if (error?.code === 'unavailable') return 'No hay conexión. Revisá internet y probá de nuevo.'
  if (error?.code === 'app/firebase-no-configurado') return 'La tienda no está conectada a Firebase.'
  return error?.message || 'No se pudo guardar el cambio. Probá de nuevo.'
}

export function useAccion() {
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')

  const ejecutar = useCallback(async (accion) => {
    setOcupado(true)
    setError('')
    try {
      await accion()
      return true
    } catch (e) {
      console.error(e)
      setError(mensajeError(e))
      return false
    } finally {
      setOcupado(false)
    }
  }, [])

  return { ocupado, error, ejecutar, setError }
}

// ---------- Diálogo (dialog nativo: foco atrapado, Escape y fondo inerte sin código extra) ----------
const SALIDA_MS = 160
const DialogoContext = createContext({ cerrar: () => {} })
export const useDialogo = () => useContext(DialogoContext)

export function Dialogo({ titulo, subtitulo, ancho = false, onClose, children }) {
  const referencia = useRef(null)
  const saliendo = useRef(false)
  const presionoFondo = useRef(false)
  const [cerrando, setCerrando] = useState(false)
  const idTitulo = useId()

  useEffect(() => {
    const dialogo = referencia.current
    if (!dialogo.open) dialogo.showModal()
    document.documentElement.classList.add('con-dialogo')
    return () => document.documentElement.classList.remove('con-dialogo')
  }, [])

  const cerrar = useCallback(() => {
    if (saliendo.current) return
    saliendo.current = true
    setCerrando(true)
    const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.setTimeout(
      () => {
        referencia.current?.close()
        onClose()
      },
      reducido ? 0 : SALIDA_MS,
    )
  }, [onClose])

  const clases = ['dialogo', ancho ? 'dialogo--ancho' : '', cerrando ? 'dialogo--saliendo' : '']

  return (
    <dialog
      ref={referencia}
      className={clases.filter(Boolean).join(' ')}
      aria-labelledby={idTitulo}
      onCancel={(evento) => {
        evento.preventDefault()
        cerrar()
      }}
      onPointerDown={(evento) => {
        presionoFondo.current = evento.target === evento.currentTarget
      }}
      onClick={(evento) => {
        if (presionoFondo.current && evento.target === evento.currentTarget) cerrar()
        presionoFondo.current = false
      }}
    >
      <DialogoContext.Provider value={{ cerrar }}>
        <div className="dialogo__panel">
          <header className="dialogo__cabecera">
            <div>
              <h2 id={idTitulo} className="dialogo__titulo">
                {titulo}
              </h2>
              {subtitulo && <p className="dialogo__subtitulo">{subtitulo}</p>}
            </div>
            <button type="button" className="icono-boton" onClick={cerrar} aria-label="Cerrar">
              <Icono nombre="cerrar" />
            </button>
          </header>
          <div className="dialogo__cuerpo">{children}</div>
        </div>
      </DialogoContext.Provider>
    </dialog>
  )
}

// ---------- Confirmación dentro de un formulario (borrar, cancelar) ----------
export function Confirmar({ children, textoSi, onSi, onNo, ocupado }) {
  return (
    <div className="confirmar" role="alert">
      <div className="confirmar__texto">{children}</div>
      <div className="acciones">
        <button type="button" className="boton boton--suave" onClick={onNo} disabled={ocupado} autoFocus>
          Volver
        </button>
        <button type="button" className="boton boton--peligro" onClick={onSi} disabled={ocupado}>
          {ocupado ? 'Un momento…' : textoSi}
        </button>
      </div>
    </div>
  )
}

// ---------- Número que se guarda al salir del campo (precio, costo, saldo) ----------
// Muestra "Guardado" un momento para confirmar que el cambio quedó.
export function NumeroEditable({ valor, onGuardar, etiqueta, min = 0, prefijo, className = '' }) {
  const [texto, setTexto] = useState(String(valor ?? ''))
  const [estado, setEstado] = useState('') // '' · guardando · guardado · error
  const [anterior, setAnterior] = useState(valor)

  if (valor !== anterior) {
    setAnterior(valor)
    setTexto(String(valor ?? ''))
  }

  useEffect(() => {
    if (estado !== 'guardado') return undefined
    const temporizador = setTimeout(() => setEstado(''), 1600)
    return () => clearTimeout(temporizador)
  }, [estado])

  const guardar = async () => {
    const numero = texto === '' ? null : Number(texto)
    if (numero === (valor ?? null)) return
    if (numero !== null && (!Number.isFinite(numero) || numero < min)) {
      setTexto(String(valor ?? ''))
      return
    }
    setEstado('guardando')
    try {
      await onGuardar(numero)
      setEstado('guardado')
    } catch (e) {
      console.error(e)
      setEstado('error')
      setTexto(String(valor ?? ''))
    }
  }

  return (
    <span className={`numero-editable numero-editable--${estado || 'quieto'} ${className}`}>
      {prefijo && <span className="numero-editable__prefijo" aria-hidden="true">{prefijo}</span>}
      <input
        type="number"
        inputMode="numeric"
        min={min}
        step="1"
        value={texto}
        aria-label={etiqueta}
        onChange={(evento) => setTexto(evento.target.value)}
        onBlur={guardar}
        onKeyDown={(evento) => {
          if (evento.key === 'Enter') evento.currentTarget.blur()
          if (evento.key === 'Escape') {
            setTexto(String(valor ?? ''))
            evento.currentTarget.blur()
          }
        }}
      />
      <span className="numero-editable__estado" role="status">
        {estado === 'guardado' && <Icono nombre="check" />}
        <span className="sr-only">
          {estado === 'guardado' ? 'Guardado' : estado === 'error' ? 'No se pudo guardar' : ''}
        </span>
      </span>
    </span>
  )
}

export const numeroSeguro = (valor) => Math.max(0, Math.round(Number(valor) || 0))
