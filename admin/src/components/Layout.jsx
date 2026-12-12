import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  BarChart3, Bell, Bot, CheckCheck, Globe, History, Inbox, LayoutDashboard, LogOut, Menu, MessagesSquare,
  Moon, Sun, Users, Vote, X,
} from 'lucide-react'
import { api, clearSession, getAdmin } from '../api.js'
import { useTema } from '../lib/tema.js'
import ChatAdmin from './ChatAdmin.jsx'
import { Carregando, tempoRelativo, useToast } from './ui.jsx'
import { desligarTempoReal, ligarTempoReal, useTempoReal } from '../lib/tempoReal.js'

const GRUPOS = [
  {
    titulo: 'Operação',
    links: [
      { to: '/', label: 'Visão geral', Icon: LayoutDashboard },
      { to: '/candidaturas', label: 'Candidaturas', Icon: Inbox, contador: 'novas' },
      { to: '/voto', label: 'Voto', Icon: Vote },
      { to: '/tecnocrata', label: 'Tecnocrata', Icon: Bot, contador: 'rascunhos', tomContador: 'neutro' },
      { to: '/mensagens', label: 'Mensagens', Icon: MessagesSquare, contador: 'mensagens' },
      { to: '/utilizadores', label: 'Utilizadores', Icon: Users },
    ],
  },
  {
    titulo: 'Gestão',
    links: [
      { to: '/relatorios', label: 'Relatórios', Icon: BarChart3 },
      { to: '/auditoria', label: 'Auditoria', Icon: History },
      { to: '/site', label: 'Site', Icon: Globe },
    ],
  },
]

function NavLinks({ onNavigate, contadores }) {
  return (
    <nav className="space-y-6 px-3" aria-label="Navegação principal">
      {GRUPOS.map((grupo) => (
        <div key={grupo.titulo}>
          <p className="admin-label px-3 pb-2 text-white/30">{grupo.titulo}</p>
          <ul className="space-y-0.5">
            {grupo.links.map(({ to, label, Icon, contador, tomContador }) => {
              const n = contador ? contadores[contador] || 0 : 0
              return (
                <li key={to}>
                  <NavLink
                    to={to}
                    end={to === '/'}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      `group relative flex min-h-10 items-center gap-3 px-3 text-sm font-medium transition-colors ${
                        isActive ? 'bg-white/[0.08] text-white' : 'text-white/55 hover:bg-white/[0.04] hover:text-white'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span className={`absolute inset-y-1.5 left-0 w-0.5 transition-colors ${isActive ? 'bg-brand text-night' : 'bg-transparent'}`} aria-hidden="true" />
                        <Icon aria-hidden="true" size={17} strokeWidth={1.8} className={isActive ? 'text-brand' : 'text-white/40 group-hover:text-white/70'} />
                        <span className="flex-1">{label}</span>
                        {n > 0 && (
                          <span className={`min-w-5 px-1.5 py-0.5 text-center font-mono text-[10px] font-bold ${tomContador === 'neutro' ? 'bg-white/15 text-white' : 'bg-brand text-night'}`}>
                            {n > 99 ? '99+' : n}
                          </span>
                        )}
                        {isActive && <span className="sr-only">(página actual)</span>}
                      </>
                    )}
                  </NavLink>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </nav>
  )
}

function Marca() {
  return (
    <Link to="/" className="flex items-center gap-3 px-6 py-6">
      <img src="/logo.png" alt="TECNATO" className="h-8 w-auto brightness-0 invert" />
      <div>
        <p className="font-mono text-[11px] font-medium tracking-[0.18em] text-white">ADMIN</p>
        <p className="mt-0.5 text-[11px] text-white/40">Centro de operações</p>
      </div>
    </Link>
  )
}

function Rodape({ admin, logout }) {
  const iniciais = (admin?.name || admin?.email || '?').split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase()
  return (
    <div className="flex items-center gap-3 border-t border-white/10 px-5 py-4">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center bg-brand font-mono text-[11px] font-bold text-night">{iniciais}</span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-medium text-white/85">{admin?.name}</p>
        <p className="truncate text-[11px] text-white/40">{admin?.email}</p>
      </div>
      <button type="button" onClick={logout} aria-label="Terminar sessão" title="Terminar sessão" className="flex h-9 w-9 items-center justify-center text-white/50 hover:bg-white/10 hover:text-brand">
        <LogOut size={16} />
      </button>
    </div>
  )
}

const TITULOS = {
  '/': 'Visão geral', '/candidaturas': 'Candidaturas', '/tecnocrata': 'Tecnocrata', '/mensagens': 'Mensagens',
  '/utilizadores': 'Utilizadores', '/relatorios': 'Relatórios', '/auditoria': 'Auditoria', '/site': 'Editor do site',
}

function Notificacoes({ naoLidas, onLidas }) {
  const [aberto, setAberto] = useState(false)
  const [lista, setLista] = useState(null)
  const caixa = useRef(null)
  const navigate = useNavigate()

  useEffect(() => {
    if (!aberto) return undefined
    api('/notificacoes').then((r) => setLista(r.notificacoes)).catch(() => setLista([]))
    const fora = (e) => { if (!caixa.current?.contains(e.target)) setAberto(false) }
    const esc = (e) => { if (e.key === 'Escape') setAberto(false) }
    document.addEventListener('mousedown', fora)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', fora); document.removeEventListener('keydown', esc) }
  }, [aberto])

  async function marcarTodas() {
    await api('/notificacoes/lidas', { method: 'POST', body: JSON.stringify({}) }).catch(() => {})
    setLista((l) => l?.map((n) => ({ ...n, lida: true })))
    onLidas()
  }

  async function abrir(n) {
    if (!n.lida) await api('/notificacoes/lidas', { method: 'POST', body: JSON.stringify({ ids: [n.id] }) }).catch(() => {})
    onLidas()
    setAberto(false)
    if (n.link) navigate(n.link)
  }

  return (
    <div ref={caixa} className="relative">
      <button type="button" onClick={() => setAberto((v) => !v)} aria-expanded={aberto} aria-label={`Notificações${naoLidas ? ` (${naoLidas} por ler)` : ''}`} className="relative flex h-10 w-10 items-center justify-center border border-line bg-surface text-ink/70 hover:border-ink hover:text-ink">
        <Bell size={17} strokeWidth={1.8} />
        {naoLidas > 0 && <span className="absolute -top-1.5 -right-1.5 min-w-5 bg-brand px-1 py-0.5 text-center font-mono text-[9px] font-bold text-night">{naoLidas > 9 ? '9+' : naoLidas}</span>}
      </button>
      {aberto && (
        <div className="toast-in absolute right-0 z-50 mt-2 w-[min(92vw,380px)] border border-line bg-surface shadow-2xl">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="text-sm font-semibold">Notificações</p>
            <button type="button" onClick={marcarTodas} className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.08em] text-ink/55 uppercase hover:text-ink"><CheckCheck size={13} /> Marcar lidas</button>
          </div>
          <ul className="max-h-[60vh] divide-y divide-line overflow-y-auto">
            {lista === null && <li className="px-4 py-6 text-center text-xs text-ink/50">A carregar…</li>}
            {lista?.length === 0 && (
              <li className="flex flex-col items-center px-4 py-10 text-center">
                <Bell size={22} className="text-ink/25" />
                <p className="mt-3 text-sm font-semibold">Tudo em dia</p>
                <p className="mt-1 text-xs text-ink/50">Novas candidaturas, selos Tecnocrata e mensagens aparecem aqui.</p>
              </li>
            )}
            {lista?.map((n) => (
              <li key={n.id}>
                <button type="button" onClick={() => abrir(n)} className={`flex w-full gap-3 px-4 py-3 text-left transition-colors hover:bg-paper ${n.lida ? '' : 'bg-brand/[0.06]'}`}>
                  <span className={`mt-1.5 h-2 w-2 shrink-0 ${n.lida ? 'bg-line' : n.tipo === 'tecnocrata' ? 'bg-brand text-night' : 'bg-ink'}`} />
                  <span className="min-w-0 flex-1">
                    <span className={`block text-sm ${n.lida ? '' : 'font-semibold'}`}>{n.titulo}</span>
                    {n.corpo && <span className="mt-0.5 block truncate text-xs text-ink/55">{n.corpo}</span>}
                    <span className="mt-1 block font-mono text-[10px] text-ink/40">{tempoRelativo(n.criado_em)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

export default function Layout() {
  const navigate = useNavigate()
  const location = useLocation()
  const admin = getAdmin()
  const toast = useToast()
  const { escuro, alternar } = useTema()
  const [drawer, setDrawer] = useState(false)
  const [contadores, setContadores] = useState({})
  const anterior = useRef(null)

  const carregarContadores = useCallback(() => {
    if (document.visibilityState === 'hidden') return
    api('/contadores', { redirectOnUnauthorized: false })
      .then((c) => {
        // Aviso imediato quando entra uma candidatura com selo Tecnocrata
        if (anterior.current && c.selo_novas > (anterior.current.selo_novas || 0)) toast('Nova candidatura com selo Tecnocrata recebida.')
        anterior.current = c
        setContadores(c)
      })
      .catch(() => {})
  }, [toast])

  // Sinais em tempo real: aviso imediato do que chegou
  useTempoReal((evento, payload) => {
    if (evento === 'mensagem' && payload?.titulo) toast(payload.titulo)
    else if ((evento === 'candidatura' || evento === 'tecnocrata') && payload?.titulo) toast(payload.titulo)
  })

  useEffect(() => {
    ligarTempoReal()
    return () => desligarTempoReal()
  }, [])

  useEffect(() => {
    carregarContadores()
    const i = setInterval(carregarContadores, 15_000)
    window.addEventListener('tecnato:contadores', carregarContadores)
    return () => { clearInterval(i); window.removeEventListener('tecnato:contadores', carregarContadores) }
  }, [carregarContadores])

  useEffect(() => {
    document.body.style.overflow = drawer ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [drawer])

  useEffect(() => { setDrawer(false) }, [location.pathname])

  async function logout() {
    await api('/logout', { method: 'POST', redirectOnUnauthorized: false }).catch(() => {})
    clearSession()
    navigate('/login')
  }

  const caminho = `/${location.pathname.split('/')[1] || ''}`
  const titulo = TITULOS[caminho] || 'Painel'

  return (
    <div className="min-h-screen bg-paper lg:flex">
      <aside className="hidden bg-night text-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col">
        <Marca />
        <div className="flex-1 overflow-y-auto pb-4"><NavLinks contadores={contadores} /></div>
        <Rodape admin={admin} logout={logout} />
      </aside>

      {drawer && <div className="fixed inset-0 z-40 bg-night/60 lg:hidden" onClick={() => setDrawer(false)} aria-hidden="true" />}
      <aside className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-night text-white transition-transform duration-200 lg:hidden ${drawer ? 'translate-x-0' : '-translate-x-full'}`} aria-hidden={!drawer}>
        <div className="flex items-center justify-between pr-3">
          <Marca />
          <button type="button" onClick={() => setDrawer(false)} aria-label="Fechar menu" className="flex h-10 w-10 items-center justify-center border border-white/20"><X size={18} /></button>
        </div>
        <div className="flex-1 overflow-y-auto pb-4"><NavLinks contadores={contadores} onNavigate={() => setDrawer(false)} /></div>
        <Rodape admin={admin} logout={logout} />
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-line bg-paper/90 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button type="button" onClick={() => setDrawer(true)} aria-label="Abrir menu" className="flex h-10 w-10 shrink-0 items-center justify-center border border-line bg-surface lg:hidden"><Menu size={18} /></button>
            <div className="min-w-0">
              <p className="admin-label text-ink/40">TECNATO / Admin</p>
              <p className="mt-0.5 truncate text-sm font-semibold">{titulo}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button type="button" onClick={alternar} aria-label={escuro ? 'Mudar para modo claro' : 'Mudar para modo escuro'} title={escuro ? 'Modo claro' : 'Modo escuro'} className="flex h-10 w-10 items-center justify-center border border-line bg-surface text-ink/70 hover:border-ink hover:text-ink">
              {escuro ? <Sun size={17} strokeWidth={1.8} /> : <Moon size={17} strokeWidth={1.8} />}
            </button>
            <Notificacoes naoLidas={contadores.notificacoes || 0} onLidas={carregarContadores} />
          </div>
        </header>

        <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Suspense fallback={<Carregando />}>
            <Outlet />
          </Suspense>
        </main>
      </div>

      {caminho !== '/mensagens' && <ChatAdmin />}
    </div>
  )
}
