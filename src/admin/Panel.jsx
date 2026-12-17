import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import Navbar from '../components/Navbar'
import ScrollToTop from '../components/ScrollToTop'
import Cargando from '../components/Cargando'
import { DatosPanelContext, useDatosPanel } from './datos'
import { mensajeError } from './ui'
import Ventas from './Ventas'
import Stock from './Stock'
import Caja from './Caja'
import Banners from './Banners'
import Categorias from './Categorias'
import './panel.css'

// Ruta /admin/*: solo entra la cuenta de la administradora
function Panel() {
  const { user, loading, isAdmin } = useAuth()
  const location = useLocation()

  if (loading) return <Cargando mensaje="Verificando tu sesión..." />

  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: location.pathname,
          aviso: 'Iniciá sesión con la cuenta de administradora para entrar al panel.',
        }}
      />
    )
  }

  if (!isAdmin) {
    return (
      <div className="panel">
        <Navbar />
        <main className="panel-acceso">
          <h1 className="panel__titulo">Acceso restringido</h1>
          <p className="panel__bajada">
            La cuenta {user.email} no tiene permiso para entrar al panel de administración.
          </p>
          <Link className="boton" to="/">
            Volver a la tienda
          </Link>
        </main>
      </div>
    )
  }

  return <PanelAdministradora />
}

function PanelAdministradora() {
  const datos = useDatosPanel()

  return (
    <div className="panel">
      <ScrollToTop />
      <Navbar panel />

      <DatosPanelContext.Provider value={datos}>
        {datos.error ? (
          <main className="panel__contenido">
            <p className="aviso aviso--error" role="alert">
              No se pudieron leer los datos del panel. {mensajeError(datos.error)}
            </p>
          </main>
        ) : datos.cargando ? (
          <Cargando mensaje="Cargando el panel..." />
        ) : (
          <Routes>
            <Route index element={<Navigate to="ventas" replace />} />
            <Route path="ventas" element={<Ventas />} />
            <Route path="stock" element={<Stock />} />
            <Route path="caja" element={<Caja />} />
            <Route path="banners" element={<Banners />} />
            <Route path="categorias" element={<Categorias />} />
            <Route path="*" element={<Navigate to="ventas" replace />} />
          </Routes>
        )}
      </DatosPanelContext.Provider>
    </div>
  )
}

export default Panel
