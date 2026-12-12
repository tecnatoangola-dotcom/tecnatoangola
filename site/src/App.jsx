import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import { SitePopup } from './components/FloatingYouTubeButton.jsx'
import AISupport from './components/AISupport.jsx'
import Footer from './components/Footer.jsx'
import Header from './components/Header.jsx'
import MobileCtaBar from './components/MobileCtaBar.jsx'
import ScrollToTop from './components/ScrollToTop.jsx'
import { AuthProvider } from './lib/auth.jsx'
import { ConteudoProvider } from './lib/conteudo.jsx'
import { IdiomaProvider } from './i18n/idioma.jsx'
import { track, trackOnce } from './lib/track.js'
import Home from './pages/Home.jsx'

// Páginas carregadas sob demanda: a Home vai no ficheiro principal, o resto
// só é descarregado quando o visitante abre essa página.
const AreasPage = lazy(() => import('./pages/AreasPage.jsx'))
const CandidaturaPage = lazy(() => import('./pages/CandidaturaPage.jsx'))
const ComoFuncionaPage = lazy(() => import('./pages/ComoFuncionaPage.jsx'))
const Confirmacao = lazy(() => import('./pages/Confirmacao.jsx'))
const Entrar = lazy(() => import('./pages/Entrar.jsx'))
const FaqPage = lazy(() => import('./pages/FaqPage.jsx'))
const NotFound = lazy(() => import('./pages/NotFound.jsx'))
const ParticiparPage = lazy(() => import('./pages/ParticiparPage.jsx'))
const Perfil = lazy(() => import('./pages/Perfil.jsx'))
const PerfilPublicoPage = lazy(() => import('./pages/PerfilPublicoPage.jsx'))
const TecnocrataPage = lazy(() => import('./pages/TecnocrataPage.jsx'))
const VotarPage = lazy(() => import('./pages/VotarPage.jsx'))
const VotarProjetoPage = lazy(() => import('./pages/VotarProjetoPage.jsx'))
const PoliticaPrivacidade = lazy(() => import('./pages/PoliticaPrivacidade.jsx'))
const ProjectoPage = lazy(() => import('./pages/ProjectoPage.jsx'))
const QuemSomos = lazy(() => import('./pages/QuemSomos.jsx'))
const Recuperar = lazy(() => import('./pages/Recuperar.jsx'))
const Redefinir = lazy(() => import('./pages/Redefinir.jsx'))
const Registar = lazy(() => import('./pages/Registar.jsx'))

function Analytics() {
  useEffect(() => {
    trackOnce('visita')

    const interval = setInterval(() => track('ping'), 60_000)
    return () => clearInterval(interval)
  }, [])

  return null
}

// Na página da Tecnocrata o chat ocupa o ecrã: escondemos a barra móvel e o
// botão flutuante para não taparem a caixa de mensagens.
function Flutuantes() {
  const { pathname } = useLocation()
  if (pathname === '/tecnocrata') return null
  return (
    <>
      <MobileCtaBar />
      <AISupport />
    </>
  )
}

export default function App() {
  return (
    <IdiomaProvider>
      <AuthProvider>
        <ConteudoProvider>
        <BrowserRouter>
          <div className="min-h-screen bg-paper pb-20 sm:pb-0">
            <Analytics />
            <ScrollToTop />
            <Header />
            <main>
              <Suspense fallback={<div className="min-h-[60vh]" aria-busy="true" />}>
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/projecto" element={<ProjectoPage />} />
                <Route path="/areas" element={<AreasPage />} />
                <Route path="/como-funciona" element={<ComoFuncionaPage />} />
                <Route path="/participar" element={<ParticiparPage />} />
                <Route path="/faq" element={<FaqPage />} />
                <Route path="/candidatura" element={<CandidaturaPage />} />
                <Route path="/quem-somos" element={<QuemSomos />} />
                <Route path="/politica-de-privacidade" element={<PoliticaPrivacidade />} />
                <Route path="/entrar" element={<Entrar />} />
                <Route path="/registar" element={<Registar />} />
                <Route path="/perfil" element={<Perfil />} />
                <Route path="/tecnocrata" element={<TecnocrataPage />} />
                <Route path="/votar" element={<VotarPage />} />
                <Route path="/votar/:slug" element={<VotarProjetoPage />} />
                <Route path="/p/:id" element={<PerfilPublicoPage />} />
                <Route path="/recuperar" element={<Recuperar />} />
                <Route path="/redefinir" element={<Redefinir />} />
                <Route path="/confirmacao" element={<Confirmacao />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
              </Suspense>
            </main>
            <Footer />
            <SitePopup />
            <Flutuantes />
          </div>
        </BrowserRouter>
        </ConteudoProvider>
      </AuthProvider>
    </IdiomaProvider>
  )
}
