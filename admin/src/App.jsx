import { lazy, Suspense, useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import { ToastProvider } from './components/ui.jsx'
import { api, clearSession, setSession } from './api.js'
import Login from './pages/Login.jsx'

// Cada página do painel é descarregada só quando é aberta.
const Candidaturas = lazy(() => import('./pages/Candidaturas.jsx'))
const Voto = lazy(() => import('./pages/Voto.jsx'))
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'))
const Relatorios = lazy(() => import('./pages/Relatorios.jsx'))
const Site = lazy(() => import('./pages/Site.jsx'))
const Usuarios = lazy(() => import('./pages/Usuarios.jsx'))
const Mensagens = lazy(() => import('./pages/Mensagens.jsx'))
const Tecnocrata = lazy(() => import('./pages/Tecnocrata.jsx'))
const Auditoria = lazy(() => import('./pages/Auditoria.jsx'))

function Protected({ children }) {
  const [state, setState] = useState('loading')

  useEffect(() => {
    api('/me', { redirectOnUnauthorized: false })
      .then((data) => {
        setSession(data.admin)
        setState('ready')
      })
      .catch(() => {
        clearSession()
        setState('denied')
      })
  }, [])

  if (state === 'loading') return <div className="grid min-h-screen place-items-center bg-paper font-mono text-xs tracking-[0.12em] text-ink/50 uppercase">A verificar sessão…</div>
  if (state === 'denied') return <Navigate to="/login" replace />
  return children
}

export default function App() {
  return (
    <ToastProvider>
    <BrowserRouter>
      <Suspense fallback={<div className="min-h-screen bg-paper" aria-busy="true" />}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          element={
            <Protected>
              <Layout />
            </Protected>
          }
        >
          <Route path="/" element={<Dashboard />} />
          <Route path="/candidaturas" element={<Candidaturas />} />
          <Route path="/voto" element={<Voto />} />
          <Route path="/utilizadores" element={<Usuarios />} />
          <Route path="/relatorios" element={<Relatorios />} />
          <Route path="/site" element={<Site />} />
          <Route path="/mensagens" element={<Mensagens />} />
          <Route path="/tecnocrata" element={<Tecnocrata />} />
          <Route path="/auditoria" element={<Auditoria />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
    </BrowserRouter>
    </ToastProvider>
  )
}
