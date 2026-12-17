import { useState } from 'react'
import { useCategorias } from '../context/CategoriasContext'
import { actualizarProducto, crearProducto, eliminarProducto, guardarCosto } from '../services/catalogo'
import { resolverImagen } from '../services/products'
import { prepararFoto } from '../utils/imagen'
import { useDatos } from './datos'
import { Campo, Confirmar, Dialogo, Icono, numeroSeguro, useAccion, useDialogo } from './ui'

const VACIO = {
  name: '',
  category: '',
  presentation: '',
  container: '',
  price: '',
  priceX10: '',
  cost: '',
  stock: '0',
  description: '',
  features: '',
  aromas: [],
  img: '',
}

const inicial = (producto, categoria) =>
  producto
    ? {
        name: producto.name ?? '',
        category: producto.category ?? categoria,
        presentation: producto.presentation ?? '',
        container: producto.container ?? '',
        price: String(producto.price ?? ''),
        priceX10: producto.priceX10 ? String(producto.priceX10) : '',
        cost: String(producto.cost ?? ''),
        stock: String(producto.stock ?? 0),
        description: producto.description ?? '',
        features: (producto.features ?? []).join('\n'),
        aromas: producto.aromas ?? [],
        img: producto.fotoPropia ? producto.img : '',
      }
    : { ...VACIO, category: categoria }

function FormularioProducto({ producto }) {
  const { productos } = useDatos()
  const { categorias } = useCategorias()
  const { cerrar } = useDialogo()
  const guardado = useAccion()
  const foto = useAccion()
  const [datos, setDatos] = useState(() => inicial(producto, categorias[0]?.id ?? ''))
  const [nuevaFragancia, setNuevaFragancia] = useState('')
  const [confirmando, setConfirmando] = useState(false)
  const ocupado = guardado.ocupado || foto.ocupado

  const cambiar = (campo) => (evento) => setDatos((d) => ({ ...d, [campo]: evento.target.value }))

  const fragancias = [
    ...new Set([...productos.flatMap((p) => p.aromas ?? []), ...datos.aromas]),
  ]

  const alternarFragancia = (nombre) =>
    setDatos((d) => ({
      ...d,
      aromas: d.aromas.includes(nombre) ? d.aromas.filter((a) => a !== nombre) : [...d.aromas, nombre],
    }))

  const sumarFragancia = () => {
    const nombre = nuevaFragancia.trim()
    if (!nombre) return
    setDatos((d) => ({ ...d, aromas: d.aromas.includes(nombre) ? d.aromas : [...d.aromas, nombre] }))
    setNuevaFragancia('')
  }

  const subirFoto = async (evento) => {
    const archivo = evento.target.files[0]
    evento.target.value = ''
    if (!archivo) return
    await foto.ejecutar(async () => {
      const img = await prepararFoto(archivo, 800)
      setDatos((d) => ({ ...d, img }))
    })
  }

  // Lo que ve la tienda: la foto propia o, si no hay, la de la categoría
  const vistaFoto = resolverImagen({ img: datos.img, category: datos.category })
  const otrasOpciones = producto?.options ?? []

  const guardar = async (evento) => {
    evento.preventDefault()
    const x10 = numeroSeguro(datos.priceX10)
    const campos = {
      name: datos.name.trim(),
      category: datos.category,
      presentation: datos.presentation.trim(),
      container: datos.container.trim(),
      price: numeroSeguro(datos.price),
      priceX10: x10 > 0 ? x10 : null,
      stock: numeroSeguro(datos.stock),
      description: datos.description.trim(),
      features: datos.features
        .split('\n')
        .map((linea) => linea.trim())
        .filter(Boolean),
      aromas: datos.aromas,
      img: datos.img,
    }

    const ok = await guardado.ejecutar(async () => {
      if (producto) {
        await actualizarProducto(producto.id, campos)
        if (numeroSeguro(datos.cost) !== producto.cost) await guardarCosto(producto.id, datos.cost)
      } else {
        await crearProducto(campos, datos.cost, productos)
      }
    })
    if (ok) cerrar()
  }

  const eliminar = async () => {
    if (await guardado.ejecutar(() => eliminarProducto(producto.id))) cerrar()
  }

  return (
    <form className="formulario" onSubmit={guardar}>
      <div className="foto-editor">
        <img className="foto-editor__imagen" src={vistaFoto} alt="" />
        <div className="foto-editor__acciones">
          <label className="boton boton--suave boton--chico boton--archivo">
            <Icono nombre="foto" />
            {datos.img ? 'Reemplazar foto' : 'Subir foto'}
            <input type="file" accept="image/*" onChange={subirFoto} disabled={ocupado} />
          </label>
          {datos.img && (
            <button
              type="button"
              className="boton boton--peligro-suave boton--chico"
              onClick={() => setDatos((d) => ({ ...d, img: '' }))}
              disabled={ocupado}
            >
              Quitar foto
            </button>
          )}
          <p className="campo__ayuda">
            {foto.ocupado
              ? 'Preparando la foto…'
              : datos.img
                ? 'Se achica sola antes de guardarse.'
                : 'Sin foto propia, la tienda muestra la foto de la categoría.'}
          </p>
          {foto.error && (
            <p className="aviso aviso--error" role="alert">
              {foto.error}
            </p>
          )}
        </div>
      </div>

      <fieldset className="grupo">
        <legend className="grupo__titulo">Producto</legend>
        <div className="campos">
          <Campo etiqueta="Nombre" className="campo--ancho">
            <input required maxLength={120} value={datos.name} onChange={cambiar('name')} />
          </Campo>
          <Campo etiqueta="Categoría">
            <select required value={datos.category} onChange={cambiar('category')}>
              {!categorias.some((c) => c.id === datos.category) && (
                <option value={datos.category}>{datos.category || 'Elegí una categoría'}</option>
              )}
              {categorias.map((categoria) => (
                <option key={categoria.id} value={categoria.id}>
                  {categoria.nombre}
                </option>
              ))}
            </select>
          </Campo>
          <Campo etiqueta="Presentación" ayuda="Por ejemplo: 50 cc, 90 g">
            <input maxLength={60} value={datos.presentation} onChange={cambiar('presentation')} />
          </Campo>
          <Campo etiqueta="Envase (opcional)">
            <input maxLength={80} value={datos.container} onChange={cambiar('container')} />
          </Campo>
          <Campo etiqueta="Descripción" className="campo--ancho">
            <textarea rows={3} maxLength={600} value={datos.description} onChange={cambiar('description')} />
          </Campo>
          <Campo etiqueta="Características" ayuda="Una por línea" className="campo--ancho">
            <textarea rows={3} value={datos.features} onChange={cambiar('features')} />
          </Campo>
        </div>
      </fieldset>

      <fieldset className="grupo">
        <legend className="grupo__titulo">Precio y stock</legend>
        <div className="campos">
          <Campo etiqueta="Precio">
            <input type="number" inputMode="numeric" min="0" step="1" required value={datos.price} onChange={cambiar('price')} />
          </Campo>
          <Campo etiqueta="Precio x10 (c/u)" ayuda="Vacío = sin precio por pack">
            <input type="number" inputMode="numeric" min="0" step="1" value={datos.priceX10} onChange={cambiar('priceX10')} />
          </Campo>
          <Campo etiqueta="Costo" ayuda="Solo lo ves vos">
            <input type="number" inputMode="numeric" min="0" step="1" value={datos.cost} onChange={cambiar('cost')} />
          </Campo>
          <Campo etiqueta="Unidades en stock">
            <input type="number" inputMode="numeric" min="0" step="1" required value={datos.stock} onChange={cambiar('stock')} />
          </Campo>
        </div>
      </fieldset>

      <fieldset className="grupo">
        <legend className="grupo__titulo">Fragancias que se pueden elegir</legend>
        <p className="grupo__nota">
          {datos.aromas.length === 0
            ? 'Sin fragancias marcadas, el producto se vende sin elegir aroma.'
            : `${datos.aromas.length} marcadas. La clienta elige una antes de agregarlo al carrito.`}
        </p>
        <div className="chips">
          {fragancias.map((nombre) => (
            <label key={nombre} className="chip">
              <input
                type="checkbox"
                checked={datos.aromas.includes(nombre)}
                onChange={() => alternarFragancia(nombre)}
              />
              <span>{nombre}</span>
            </label>
          ))}
        </div>
        <div className="fila-agregar">
          <Campo etiqueta="Fragancia nueva">
            <input
              value={nuevaFragancia}
              maxLength={60}
              onChange={(e) => setNuevaFragancia(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  sumarFragancia()
                }
              }}
            />
          </Campo>
          <button type="button" className="boton boton--suave boton--chico" onClick={sumarFragancia}>
            <Icono nombre="mas" />
            Sumar
          </button>
        </div>
        {otrasOpciones.length > 0 && (
          <p className="grupo__nota">
            Además se elige:{' '}
            {otrasOpciones.map((o) => `${o.label} (${o.choices.join(', ')})`).join(' · ')}. Eso no cambia desde acá.
          </p>
        )}
      </fieldset>

      {guardado.error && (
        <p className="aviso aviso--error" role="alert">
          {guardado.error}
        </p>
      )}

      {confirmando ? (
        <Confirmar
          textoSi="Sí, eliminar producto"
          onSi={eliminar}
          onNo={() => setConfirmando(false)}
          ocupado={ocupado}
        >
          <p>
            <b>¿Eliminar {producto.name}?</b> Deja de verse en la tienda. Las ventas que ya lo incluyen se
            conservan. No se puede deshacer.
          </p>
        </Confirmar>
      ) : (
        <div className="acciones acciones--pie">
          {producto && (
            <button
              type="button"
              className="boton boton--peligro-suave"
              onClick={() => setConfirmando(true)}
              disabled={ocupado}
            >
              <Icono nombre="papelera" />
              Eliminar producto
            </button>
          )}
          <span className="acciones__relleno" />
          <button type="button" className="boton boton--suave" onClick={cerrar} disabled={ocupado}>
            Cancelar
          </button>
          <button className="boton" disabled={ocupado}>
            {guardado.ocupado ? 'Guardando…' : producto ? 'Guardar cambios' : 'Agregar producto'}
          </button>
        </div>
      )}
    </form>
  )
}

function ProductoEditor({ producto, onClose }) {
  return (
    <Dialogo titulo={producto ? 'Editar producto' : 'Nuevo producto'} onClose={onClose} ancho>
      <FormularioProducto producto={producto} />
    </Dialogo>
  )
}

export default ProductoEditor
