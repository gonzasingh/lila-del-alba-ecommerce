// Servicio de banners (novedades y promociones del carrusel de la home).
//
// Las diapositivas NO están escritas en el código. Se buscan en este orden:
//  1. Con Firebase configurado, en la colección "banners" de Firestore: se editan desde la
//     consola de Firebase y el sitio cambia SIN volver a publicarlo.
//  2. Si no, en el JSON de VITE_BANNERS_URL (URL remota) o en /banners.json (carpeta public).
//  3. Si nada se puede leer, se muestra una diapositiva de respaldo para que el banner nunca quede vacío.
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore'
import { db, exigirFirebase, firebaseConfigured } from '../firebase/config'

const URL_BANNERS = import.meta.env.VITE_BANNERS_URL || '/banners.json'
const MAX_DIAPOSITIVAS = 10

// Diapositiva de respaldo (si el JSON no se puede leer o no tiene diapositivas válidas)
const RESPALDO = [
  {
    id: 'respaldo',
    title: 'Una colección para cualquier espacio y momento',
    text: 'Velas, difusores, spray textil y cuidado personal. Todas las fragancias son aptas para velas, difusores y spray textil.',
    buttonText: 'Ver productos',
    link: '#catalogo',
    image: '/banners/hero.webp',
    imageAlt: 'Mujer sonriendo con una toalla en el pelo y una crema en la mano',
    imageFit: 'contain',
    theme: 'lila',
  },
]

export const TEMAS = { lila: 'Lila', amanecer: 'Amanecer', noche: 'Noche' }
export const AJUSTES = {
  contain: 'Recortada, apoyada abajo a la derecha',
  cover: 'Foto completa en la mitad derecha',
}

// Solo se aceptan rutas internas ("/category/hogar"), anclas ("#catalogo") o https.
// Así un JSON mal escrito (o manipulado) no puede inyectar, por ejemplo, "javascript:...".
export const esEnlaceSeguro = (valor) =>
  typeof valor === 'string' &&
  (/^\/(?!\/)/.test(valor) || /^#[\w-]+$/.test(valor) || /^https:\/\//i.test(valor))

// Solo rutas internas, https o fotos subidas desde el panel (data:image/...) para las imágenes
const esImagenSegura = (valor) =>
  typeof valor === 'string' &&
  (/^\/(?!\/)/.test(valor) ||
    /^https:\/\//i.test(valor) ||
    /^data:image\/(jpeg|png|webp);base64,/.test(valor))

const fechaDe = (texto, hora) => {
  const fecha = texto ? new Date(`${texto}T${hora}`) : null
  return fecha && !Number.isNaN(fecha.getTime()) ? fecha : null
}

// visible · programado (todavía no empezó) · vencido · oculto. from / to son opcionales, formato AAAA-MM-DD
export const estadoBanner = (slide, hoy = new Date()) => {
  if (slide.active === false) return 'oculto'
  const desde = fechaDe(slide.from, '00:00:00')
  const hasta = fechaDe(slide.to, '23:59:59')
  if (desde && hoy < desde) return 'programado'
  if (hasta && hoy > hasta) return 'vencido'
  return 'visible'
}

// Una diapositiva con todos sus campos válidos (lo inválido se descarta o se completa)
export const limpiarDiapositiva = (slide, indice = 0) => ({
  id: String(slide.id ?? `slide-${indice}`),
  title: typeof slide.title === 'string' ? slide.title.trim() : '',
  text: typeof slide.text === 'string' ? slide.text : '',
  buttonText: typeof slide.buttonText === 'string' ? slide.buttonText : '',
  link: esEnlaceSeguro(slide.link) ? slide.link : '',
  image: esImagenSegura(slide.image) ? slide.image : '',
  imageAlt: typeof slide.imageAlt === 'string' ? slide.imageAlt : '',
  imageFit: slide.imageFit in AJUSTES ? slide.imageFit : 'contain',
  theme: slide.theme in TEMAS ? slide.theme : 'lila',
})

// Limpia lo que llega del JSON: descarta lo inválido y completa lo que falta
export const normalizarDiapositivas = (datos) => {
  const lista = Array.isArray(datos) ? datos : datos?.slides
  if (!Array.isArray(lista)) return []

  return lista
    .filter((slide) => slide && typeof slide.title === 'string' && slide.title.trim() !== '')
    .filter((slide) => estadoBanner(slide) === 'visible')
    .slice(0, MAX_DIAPOSITIVAS)
    .map(limpiarDiapositiva)
}

// Documentos de la colección "banners", ordenados por el campo "order"
const leerDeFirestore = async () => {
  const respuesta = await getDocs(collection(db, 'banners'))
  return respuesta.docs
    .map((documento) => ({ ...documento.data(), id: documento.id }))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
}

// Devuelve una Promise con las diapositivas vigentes. Nunca se rechaza: ante cualquier error devuelve el respaldo.
export const getBanners = async (signal) => {
  if (firebaseConfigured) {
    try {
      const documentos = await leerDeFirestore()
      // Si la colección está vacía todavía no se cargó nada: se sigue con el JSON
      if (documentos.length > 0) return normalizarDiapositivas(documentos)
    } catch (error) {
      console.warn('No se pudieron leer los banners de Firestore:', error.message)
    }
  }

  try {
    // no-cache: el navegador siempre revalida, así los cambios del JSON se ven al recargar
    const respuesta = await fetch(URL_BANNERS, { signal, cache: 'no-cache' })
    if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`)

    const diapositivas = normalizarDiapositivas(await respuesta.json())
    // Si el JSON es válido pero no hay nada vigente, no se muestra banner
    return diapositivas
  } catch (error) {
    // Una lectura cancelada (el componente se desmontó) no es un error real
    if (error.name === 'AbortError') throw error
    return RESPALDO
  }
}

// ---------- Edición desde el panel ----------

export const MAX_BANNERS = MAX_DIAPOSITIVAS

const datosBanner = (banner) => ({
  title: banner.title.trim(),
  text: banner.text.trim(),
  buttonText: banner.buttonText.trim(),
  link: banner.buttonText.trim() ? banner.link.trim() : '',
  image: banner.image,
  imageAlt: banner.image ? banner.imageAlt.trim() : '',
  imageFit: banner.imageFit,
  theme: banner.theme,
  active: banner.active,
  from: banner.from || '',
  to: banner.to || '',
})

export const crearBanner = async (banner, orden) => {
  exigirFirebase()
  const referencia = doc(collection(db, 'banners'))
  await setDoc(referencia, { ...datosBanner(banner), order: orden, updatedAt: serverTimestamp() })
}

export const actualizarBanner = async (id, banner) => {
  exigirFirebase()
  await updateDoc(doc(db, 'banners', id), { ...datosBanner(banner), updatedAt: serverTimestamp() })
}

export const eliminarBanner = async (id) => {
  exigirFirebase()
  await deleteDoc(doc(db, 'banners', id))
}

// Guarda el orden nuevo (ids de arriba a abajo)
export const ordenarBanners = async (ids) => {
  exigirFirebase()
  const lote = writeBatch(db)
  ids.forEach((id, posicion) => lote.update(doc(db, 'banners', id), { order: posicion }))
  await lote.commit()
}

// Copia a Firestore los banners de banners.json, para poder editarlos desde el panel
export const importarBannersActuales = async () => {
  exigirFirebase()
  const respuesta = await fetch(URL_BANNERS, { cache: 'no-cache' })
  if (!respuesta.ok) throw new Error('No se pudo leer banners.json.')
  const datos = await respuesta.json()
  const lista = (Array.isArray(datos) ? datos : datos?.slides) ?? []

  const lote = writeBatch(db)
  lista.slice(0, MAX_DIAPOSITIVAS).forEach((slide, posicion) => {
    const limpia = limpiarDiapositiva(slide, posicion)
    lote.set(doc(db, 'banners', limpia.id), {
      ...datosBanner({ ...limpia, active: slide.active !== false, from: slide.from, to: slide.to }),
      order: posicion,
      updatedAt: serverTimestamp(),
    })
  })
  await lote.commit()
  return lista.length
}
