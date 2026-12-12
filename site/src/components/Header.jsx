import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { NAV_LINKS, NAV_TEXTOS, whatsappUrl } from '../constants.js'
import { useIdioma } from '../i18n/idioma.jsx'
import { useAuth } from '../lib/authContext.js'
import { useContadores } from '../lib/conta.js'
import { useVotacaoVisivel } from '../lib/votacaoVisivel.js'
import { useTema } from '../lib/tema.js'
import SeletorIdioma from './SeletorIdioma.jsx'

const DESKTOP_HREFS = ['/projecto', '/areas', '/como-funciona', '/quem-somos']

const T = {
  pt: {
    inicio: 'TECNATO — início',
    perfil: 'Perfil',
    entrar: 'Entrar',
    apresentar: 'Apresentar projecto',
    votar: 'Votar',
    votarLongo: 'Votar nos projectos',
    abrirMenu: 'Abrir menu',
    fecharMenu: 'Fechar menu',
    apresentarLongo: 'Apresentar o meu projecto',
    meuPerfil: 'O meu perfil',
    entrarCriar: 'Entrar / Criar conta',
    whatsapp: 'Falar por WhatsApp',
    idioma: 'Idioma',
    temaClaro: 'Mudar para modo claro',
    temaEscuro: 'Mudar para modo escuro',
    tema: 'Modo escuro',
    notificacoes: 'Notificações',
    tecnocrata: 'Candidatar com a Tecnocrata',
  },
  en: {
    inicio: 'TECNATO — home',
    perfil: 'Profile',
    entrar: 'Sign in',
    apresentar: 'Present project',
    votar: 'Vote',
    votarLongo: 'Vote for projects',
    abrirMenu: 'Open menu',
    fecharMenu: 'Close menu',
    apresentarLongo: 'Present my project',
    meuPerfil: 'My profile',
    entrarCriar: 'Sign in / Create account',
    whatsapp: 'Chat on WhatsApp',
    idioma: 'Language',
    temaClaro: 'Switch to light mode',
    temaEscuro: 'Switch to dark mode',
    tema: 'Dark mode',
    notificacoes: 'Notifications',
    tecnocrata: 'Apply with Tecnocrata',
  },
}

function IconeTema({ escuro }) {
  return escuro ? (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" className="h-[18px] w-[18px]">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-[18px] w-[18px]">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  )
}

function IconeSino() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-[18px] w-[18px]">
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
    </svg>
  )
}

export default function Header() {
  const [open, setOpen] = useState(false)
  const { user } = useAuth()
  const { escuro, alternar } = useTema()
  const contadores = useContadores(user)
  const votacaoVisivel = useVotacaoVisivel()
  const porLer = contadores.mensagens + contadores.notificacoes
  const { lang } = useIdioma()
  const c = T[lang]
  const nav = NAV_TEXTOS[lang]
  const wa = whatsappUrl(lang)

  const DESKTOP_LINKS = NAV_LINKS.filter((link) => DESKTOP_HREFS.includes(link.href))

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [open])

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-line bg-paper/95 backdrop-blur-md">
        <div className="mx-auto flex h-15 max-w-[1440px] items-center justify-between gap-4 border-x border-line px-5 sm:h-18 sm:px-8 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:px-10">
          <Link to="/" aria-label={c.inicio} className="flex items-center lg:justify-self-start">
            <img
              src="/logo/TECNATO.png"
              alt="TECNATO"
              className="logo-adaptavel h-9 w-auto sm:h-10"
              width="1772"
              height="905"
            />
          </Link>

          <nav className="hidden items-center gap-1 lg:flex">
            {DESKTOP_LINKS.map((link) =>
              link.href.startsWith('/') && !link.href.includes('#') ? (
                <Link
                  key={link.href}
                  to={link.href}
                  className="relative px-3 py-2 font-mono text-[10px] tracking-[0.11em] uppercase text-ink/65 transition-colors after:absolute after:inset-x-3 after:bottom-0 after:h-px after:origin-left after:scale-x-0 after:bg-ink after:transition-transform hover:text-ink hover:after:scale-x-100"
                >
                  {nav[link.chave]}
                </Link>
              ) : (
                <a
                  key={link.href}
                  href={link.href}
                  className="relative px-3 py-2 font-mono text-[10px] tracking-[0.11em] uppercase text-ink/65 transition-colors after:absolute after:inset-x-3 after:bottom-0 after:h-px after:origin-left after:scale-x-0 after:bg-ink after:transition-transform hover:text-ink hover:after:scale-x-100"
                >
                  {nav[link.chave]}
                </a>
              ),
            )}
          </nav>

          <div className="flex h-full items-center gap-0 lg:justify-self-end">
            <div className="mr-1 block">
              <SeletorIdioma />
            </div>
            <button
              type="button"
              onClick={alternar}
              aria-label={escuro ? c.temaClaro : c.temaEscuro}
              title={escuro ? c.temaClaro : c.temaEscuro}
              className="flex h-10 w-10 items-center justify-center text-ink/65 transition-colors hover:text-ink"
            >
              <IconeTema escuro={escuro} />
            </button>
            {user && (
              <Link
                to="/perfil?aba=notificacoes"
                aria-label={`${c.notificacoes}${porLer ? ` (${porLer})` : ''}`}
                title={c.notificacoes}
                className="relative flex h-10 w-10 items-center justify-center text-ink/65 transition-colors hover:text-ink"
              >
                <IconeSino />
                {porLer > 0 && (
                  <span className="absolute top-1.5 right-1 flex h-4 min-w-4 items-center justify-center bg-brand px-1 font-mono text-[9px] font-bold text-night">
                    {porLer > 9 ? '9+' : porLer}
                  </span>
                )}
              </Link>
            )}
            <Link
              to={user ? '/perfil' : '/entrar'}
              className="hidden h-full items-center px-4 font-mono text-[10px] tracking-[0.12em] uppercase text-ink/65 transition-colors hover:text-ink sm:flex"
            >
              {user ? c.perfil : c.entrar}
            </Link>
            <Link
              to="/candidatura"
              className="hidden h-10 items-center bg-ink px-5 font-mono text-[10px] font-medium tracking-[0.12em] uppercase text-paper transition-all hover:-translate-y-0.5 hover:bg-brand hover:text-night sm:inline-flex"
            >
              {c.apresentar}
            </Link>
            {votacaoVisivel && <Link
              to="/votar"
              className="ml-2 hidden h-10 items-center gap-2 border border-ink bg-brand px-4 font-mono text-[10px] font-medium tracking-[0.12em] uppercase text-night transition-all hover:-translate-y-0.5 hover:shadow-[3px_3px_0_0_var(--color-ink)] sm:inline-flex"
            >
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 12 2 2 4-4" /><path d="M5 7c0-1.1.9-2 2-2h10a2 2 0 0 1 2 2v12H5V7Z" /><path d="M22 19H2" /></svg>
              {c.votar}
            </Link>}
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-label={c.abrirMenu}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-line lg:hidden"
            >
              <span className="relative block h-3.5 w-5">
                <span className="absolute inset-x-0 top-0 h-0.5 bg-ink" />
                <span className="absolute inset-x-0 top-1.5 h-0.5 bg-ink" />
                <span className="absolute inset-x-0 bottom-0 h-0.5 bg-ink" />
              </span>
            </button>
          </div>
        </div>
      </header>

      {open && (
        <div className="fixed inset-0 z-60 flex flex-col bg-night text-white lg:hidden">
          <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
            <div className="rounded-lg bg-surface px-3 py-2">
              <img src="/logo/TECNATO.png" alt="TECNATO" className="h-8 w-auto" />
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={c.fecharMenu}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 text-xl"
            >
              ✕
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto px-5 py-6">
            <ul className="space-y-1">
              {NAV_LINKS.map((link) => (
                <li key={link.href}>
                  {link.href.startsWith('/') && !link.href.includes('#') ? (
                    <Link
                      to={link.href}
                      onClick={() => setOpen(false)}
                      className="flex min-h-12 items-center border-b border-white/10 font-display text-xl font-semibold"
                    >
                      {nav[link.chave]}
                    </Link>
                  ) : (
                    <a
                      href={link.href}
                      onClick={() => setOpen(false)}
                      className="flex min-h-12 items-center border-b border-white/10 font-display text-xl font-semibold"
                    >
                      {nav[link.chave]}
                    </a>
                  )}
                </li>
              ))}
            </ul>

            <div className="mt-8 space-y-3">
              <Link
                to="/candidatura"
                onClick={() => setOpen(false)}
                className="flex min-h-12 items-center justify-center rounded-full bg-brand px-6 py-3.5 text-sm font-semibold text-night"
              >
                {c.apresentarLongo}
              </Link>
              {votacaoVisivel && <Link
                to="/votar"
                onClick={() => setOpen(false)}
                className="flex min-h-12 items-center justify-center gap-2 border border-white/25 bg-white/5 px-6 py-3.5 text-sm font-semibold text-white"
              >
                {c.votarLongo}
              </Link>}
              <Link
                to="/tecnocrata"
                onClick={() => setOpen(false)}
                className="flex min-h-12 items-center justify-center rounded-full border border-brand/60 px-6 py-3.5 text-sm font-semibold text-brand"
              >
                {c.tecnocrata}
              </Link>
              <Link
                to={user ? '/perfil' : '/entrar'}
                onClick={() => setOpen(false)}
                className="flex min-h-12 items-center justify-center rounded-full border border-white/25 px-6 py-3.5 text-sm font-semibold"
              >
                {user ? c.meuPerfil : c.entrarCriar}
              </Link>
              <a
                href={wa}
                target="_blank"
                rel="noreferrer"
                onClick={() => setOpen(false)}
                className="flex min-h-12 items-center justify-center rounded-full border border-white/25 px-6 py-3.5 text-sm font-semibold"
              >
                {c.whatsapp}
              </a>
              <div className="flex items-center justify-between rounded-full border border-white/25 px-5 py-3">
                <span className="text-sm font-semibold">{c.idioma}</span>
                <SeletorIdioma tom="escuro" />
              </div>
              <button
                type="button"
                onClick={alternar}
                aria-pressed={escuro}
                className="flex w-full items-center justify-between rounded-full border border-white/25 px-5 py-3"
              >
                <span className="text-sm font-semibold">{c.tema}</span>
                <span className={`relative h-6 w-11 border border-white/30 transition-colors ${escuro ? 'bg-brand text-night' : 'bg-white/10'}`}>
                  <span className={`absolute top-0.5 h-4.5 w-4.5 bg-surface transition-all ${escuro ? 'left-5.5' : 'left-0.5'}`} />
                </span>
              </button>
            </div>
          </nav>
        </div>
      )}
    </>
  )
}
