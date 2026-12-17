// Las fotos que se suben desde el panel se achican en el navegador y se guardan dentro del documento
// de Firestore (como data URL), así no hace falta configurar Firebase Storage.
// Firestore admite hasta 1 MB por documento: cada foto queda bastante por debajo.

const leerImagen = (archivo) =>
  new Promise((resolve, reject) => {
    if (!archivo?.type?.startsWith('image/')) {
      reject(new Error('El archivo no es una imagen.'))
      return
    }
    const lector = new FileReader()
    lector.onerror = () => reject(new Error('No se pudo leer el archivo.'))
    lector.onload = () => {
      const imagen = new Image()
      imagen.onerror = () => reject(new Error('El archivo no es una imagen válida.'))
      imagen.onload = () => resolve(imagen)
      imagen.src = lector.result
    }
    lector.readAsDataURL(archivo)
  })

const dibujar = (imagen, anchoMaximo) => {
  const escala = Math.min(1, anchoMaximo / imagen.width)
  const lienzo = document.createElement('canvas')
  lienzo.width = Math.max(1, Math.round(imagen.width * escala))
  lienzo.height = Math.max(1, Math.round(imagen.height * escala))
  const contexto = lienzo.getContext('2d', { willReadFrequently: true })
  contexto.drawImage(imagen, 0, 0, lienzo.width, lienzo.height)
  return { lienzo, contexto }
}

const tieneTransparencia = ({ lienzo, contexto }) => {
  const { data } = contexto.getImageData(0, 0, lienzo.width, lienzo.height)
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 250) return true
  }
  return false
}

const MAX_CARACTERES = 600_000
const ANCHOS = [1000, 800, 640, 520, 420]

// Si la foto tiene fondo transparente (un PNG recortado) se guarda en WebP para conservarlo
const codificar = (dibujo, puedeTenerAlfa) => {
  if (puedeTenerAlfa && tieneTransparencia(dibujo)) {
    const webp = dibujo.lienzo.toDataURL('image/webp', 0.86)
    return webp.startsWith('data:image/webp') ? webp : dibujo.lienzo.toDataURL('image/png')
  }
  return dibujo.lienzo.toDataURL('image/jpeg', 0.82)
}

// Devuelve la foto lista para guardar. anchoMaximo: 900 para productos, 1000 para banners
export const prepararFoto = async (archivo, anchoMaximo = 900) => {
  const imagen = await leerImagen(archivo)
  const puedeTenerAlfa = archivo.type !== 'image/jpeg'

  for (const ancho of ANCHOS.filter((a) => a <= anchoMaximo)) {
    const resultado = codificar(dibujar(imagen, ancho), puedeTenerAlfa)
    if (resultado.length <= MAX_CARACTERES) return resultado
  }
  throw new Error('La foto pesa demasiado aun achicada. Probá con otra.')
}
