// Datos generales de la tienda que se editan desde el panel (config/tienda). Hoy: el WhatsApp de pedidos.
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore'
import { db, exigirFirebase } from '../firebase/config'
import { WHATSAPP_POR_DEFECTO } from '../constants/admin'
import { esNumeroWhatsapp } from '../utils/whatsapp'

const referencia = () => doc(db, 'config', 'tienda')

export const numeroWhatsapp = (datos) =>
  esNumeroWhatsapp(datos?.whatsapp) ? datos.whatsapp : WHATSAPP_POR_DEFECTO

// Nunca se rechaza: si no se puede leer, se usa el número por defecto
export const obtenerWhatsapp = async () => {
  if (!db) return WHATSAPP_POR_DEFECTO
  try {
    return numeroWhatsapp((await getDoc(referencia())).data())
  } catch {
    return WHATSAPP_POR_DEFECTO
  }
}

export const guardarWhatsapp = async (numero) => {
  exigirFirebase()
  await setDoc(referencia(), { whatsapp: numero, updatedAt: serverTimestamp() }, { merge: true })
}
