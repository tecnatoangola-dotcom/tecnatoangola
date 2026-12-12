import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import MarkdownSimples from '../components/MarkdownSimples.jsx'
import { whatsappUrl } from '../constants.js'
import { STATUS_STYLES, fetchCandidaturas } from '../lib/candidaturas.js'
import { actualizarContadores, conta } from '../lib/conta.js'
import { useAuth } from '../lib/authContext.js'
import { MUNICIPIOS } from '../lib/regrasCandidatura.js'
import { isSupabaseConfigured, supabase } from '../lib/supabase.js'
import { useSeo } from '../lib/seo.jsx'
import { useIdioma } from '../i18n/idioma.jsx'

const T = {
  pt: {
    seo: 'O meu perfil', inicio: '← Início', label: 'O meu perfil', sair: 'Terminar sessão', alterarFoto: 'Alterar foto de perfil',
    abas: { candidaturas: 'Candidaturas', mensagens: 'Mensagens', notificacoes: 'Notificações', perfil: 'Dados e contacto', publico: 'Perfil público' },
    nova: '+ Nova candidatura', comTecnocrata: 'Candidatar com a Tecnocrata',
    aCarregar: 'A carregar…', vazioCand: 'Ainda não tens candidaturas.', vazioCandTexto: 'Envia o vídeo da tua equipa e acompanha aqui o estado, as versões e as notas da equipa.',
    apresentar: 'Apresentar o meu projecto',
    passos: ['Enviada', 'Em verificação', 'Decisão'], rejeitada: 'Candidatura não aprovada nesta fase — fala connosco para saber mais.',
    enviadaEm: 'Enviada em', versao: 'Versão', historico: 'Histórico', recado: 'Nota da equipa TECNATO', selo: 'Selo Tecnocrata', tipo: 'Tipo',
    pdf: 'Comprovativo PDF', perguntar: 'Perguntar sobre esta candidatura',
    eventos: { criada: 'Candidatura criada', estado: 'Estado alterado', nota: 'Nota da equipa', edicao: 'Dados editados' },
    autores: { utilizador: 'tu', admin: 'equipa TECNATO', tecnocrata: 'Tecnocrata', sistema: 'sistema' },
    status: { submetida: 'Enviada', em_verificacao: 'Em verificação', aprovada: 'Aprovada', rejeitada: 'Não seleccionada' },
    msgVazio: 'Ainda não há mensagens.', msgVazioTexto: 'Escreve à equipa TECNATO — respondemos aqui e avisamos-te nas notificações.',
    msgEscreve: 'Escreve a tua mensagem…', msgEnviar: 'Enviar', msgSobre: 'Sobre', msgNenhuma: 'Geral', equipa: 'Equipa TECNATO', tu: 'Tu', lida: 'lida',
    notVazio: 'Sem notificações.', notVazioTexto: 'Quando a tua candidatura mudar de estado ou receberes uma mensagem, aparece aqui.', marcarTodas: 'Marcar todas como lidas', abrir: 'Abrir',
    nome: 'Nome', email: 'Email', whatsapp: 'WhatsApp', telefone: 'Telefone', municipio: 'Município', bio: 'Sobre ti', contacto: 'Como preferes ser contactado?',
    contactos: { email: 'Email', whatsapp: 'WhatsApp', plataforma: 'Mensagens na plataforma' },
    aceitaNotif: 'Receber notificações sobre candidaturas e mensagens', guardar: 'Guardar alterações', aGuardar: 'A guardar…', guardado: 'Alterações guardadas ✓',
    publicoTitulo: 'Mostrar o meu perfil no site', publicoTexto: 'Escolhe o que outras pessoas podem ver. Nada é público sem a tua autorização.',
    publicoCampos: { nome: 'Nome (sempre visível quando o perfil é público)', foto: 'Foto de perfil', municipio: 'Município', bio: 'Sobre ti', projectos_aprovados: 'Projectos aprovados', whatsapp: 'WhatsApp' },
    publicoLink: 'O teu perfil público', copiar: 'Copiar link', copiado: 'Copiado ✓',
    duvidas: 'Preferes falar directamente?', falarWhatsapp: 'Fala connosco por WhatsApp', erroFoto: 'Não foi possível enviar a foto.', erroFotoTipo: 'Escolhe uma imagem.',
    tentar: 'Tentar de novo', locale: 'pt-PT', escolhe: 'Escolhe…',
  },
  en: {
    seo: 'My profile', inicio: '← Home', label: 'My profile', sair: 'Sign out', alterarFoto: 'Change profile photo',
    abas: { candidaturas: 'Applications', mensagens: 'Messages', notificacoes: 'Notifications', perfil: 'Details & contact', publico: 'Public profile' },
    nova: '+ New application', comTecnocrata: 'Apply with Tecnocrata',
    aCarregar: 'Loading…', vazioCand: 'You have no applications yet.', vazioCandTexto: "Submit your team's video and follow its status, versions and team notes here.",
    apresentar: 'Present my project',
    passos: ['Submitted', 'Under review', 'Decision'], rejeitada: 'Not approved at this stage — talk to us to learn more.',
    enviadaEm: 'Submitted on', versao: 'Version', historico: 'History', recado: 'Note from the TECNATO team', selo: 'Tecnocrata seal', tipo: 'Type',
    pdf: 'PDF receipt', perguntar: 'Ask about this application',
    eventos: { criada: 'Application created', estado: 'Status changed', nota: 'Team note', edicao: 'Details edited' },
    autores: { utilizador: 'you', admin: 'TECNATO team', tecnocrata: 'Tecnocrata', sistema: 'system' },
    status: { submetida: 'Submitted', em_verificacao: 'Under review', aprovada: 'Approved', rejeitada: 'Not selected' },
    msgVazio: 'No messages yet.', msgVazioTexto: 'Write to the TECNATO team — we reply here and let you know in your notifications.',
    msgEscreve: 'Type your message…', msgEnviar: 'Send', msgSobre: 'About', msgNenhuma: 'General', equipa: 'TECNATO team', tu: 'You', lida: 'read',
    notVazio: 'No notifications.', notVazioTexto: 'When your application changes status or you get a message, it shows up here.', marcarTodas: 'Mark all as read', abrir: 'Open',
    nome: 'Name', email: 'Email', whatsapp: 'WhatsApp', telefone: 'Phone', municipio: 'Municipality', bio: 'About you', contacto: 'How do you prefer to be contacted?',
    contactos: { email: 'Email', whatsapp: 'WhatsApp', plataforma: 'Platform messages' },
    aceitaNotif: 'Get notifications about applications and messages', guardar: 'Save changes', aGuardar: 'Saving…', guardado: 'Changes saved ✓',
    publicoTitulo: 'Show my profile on the site', publicoTexto: 'Choose what other people can see. Nothing is public without your permission.',
    publicoCampos: { nome: 'Name (always visible when public)', foto: 'Profile photo', municipio: 'Municipality', bio: 'About you', projectos_aprovados: 'Approved projects', whatsapp: 'WhatsApp' },
    publicoLink: 'Your public profile', copiar: 'Copy link', copiado: 'Copied ✓',
    duvidas: 'Prefer to talk directly?', falarWhatsapp: 'Chat with us on WhatsApp', erroFoto: 'Could not upload the photo.', erroFotoTipo: 'Choose an image.',
    tentar: 'Try again', locale: 'en-GB', escolhe: 'Choose…',
  },
}

const ABAS = ['candidaturas', 'mensagens', 'notificacoes', 'perfil', 'publico']
const ICONES = {
  candidaturas: 'M4 4h16v16H4zM8 9h8M8 13h8M8 17h5',
  mensagens: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z',
  notificacoes: 'M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0',
  perfil: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  publico: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20',
}
const INPUT = 'min-h-11 w-full border border-line bg-surface px-3.5 text-[15px] text-ink placeholder:text-ink/35 focus:border-ink focus:outline-none'

function Icone({ d, className = 'h-4 w-4' }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true"><path d={d} /></svg>
}

function data(iso, lang, comHora = false) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString(T[lang].locale, { day: '2-digit', month: 'short', year: 'numeric', ...(comHora ? { hour: '2-digit', minute: '2-digit' } : {}) })
}

function Vazio({ icone, titulo, texto, children }) {
  return (
    <div className="flex flex-col items-center border border-dashed border-line bg-surface px-6 py-12 text-center">
      <span className="flex h-14 w-14 items-center justify-center border border-line bg-paper text-ink/40"><Icone d={icone} className="h-6 w-6" /></span>
      <p className="mt-4 text-base font-semibold">{titulo}</p>
      <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-ink/60">{texto}</p>
      {children && <div className="mt-5">{children}</div>}
    </div>
  )
}

function SeloMini({ label }) {
  return (
    <span className="inline-flex items-center gap-1.5 bg-brand px-2 py-1 font-mono text-[10px] font-medium tracking-[0.08em] text-night uppercase">
      <svg viewBox="0 0 24 24" className="h-3 w-3" fill="currentColor" aria-hidden="true"><path d="M12 2l2.2 6.1L20 6l-3.4 5.3L22 14l-6.1.9L15 22l-3-5.6L9 22l-.9-7.1L2 14l5.4-2.7L4 6l5.8 2.1z" /></svg>
      {label}
    </span>
  )
}

// ── Candidaturas com histórico ──
function Candidaturas({ rows, c, lang, nome, email, onPerguntar }) {
  const [aberta, setAberta] = useState(null)
  const [pdf, setPdf] = useState('')

  async function comprovativo(row) {
    setPdf(row.referencia)
    try {
      const { gerarComprovativo } = await import('../lib/comprovativo.js')
      await gerarComprovativo(row, { nome, email, lang })
    } finally {
      setPdf('')
    }
  }

  if (!rows.length) {
    return (
      <Vazio icone={ICONES.candidaturas} titulo={c.vazioCand} texto={c.vazioCandTexto}>
        <div className="flex flex-wrap justify-center gap-2">
          <Link to="/tecnocrata" className="inline-flex min-h-11 items-center bg-brand px-5 text-sm font-semibold text-night">{c.comTecnocrata}</Link>
          <Link to="/candidatura" className="inline-flex min-h-11 items-center border border-ink/25 px-5 text-sm font-semibold">{c.apresentar}</Link>
        </div>
      </Vazio>
    )
  }

  return (
    <ul className="space-y-4">
      {rows.map((row) => {
        const ordem = ['submetida', 'em_verificacao', 'aprovada']
        const actual = Math.max(ordem.indexOf(row.status), row.status === 'rejeitada' ? 2 : 0)
        const historico = row.historico || []
        return (
          <li key={row.referencia} className="border border-line bg-surface">
            <div className="p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-mono text-[11px] tracking-[0.12em] text-ink/45 uppercase">
                    {row.referencia}
                    {row.versao > 1 && <span>· {c.versao} {row.versao}</span>}
                  </p>
                  <h2 className="mt-1.5 text-xl font-semibold tracking-[-0.02em]">{row.projecto}</h2>
                  <p className="mt-1 text-sm text-ink/60">{row.equipa} · {row.municipio}</p>
                  <p className="mt-0.5 text-xs text-ink/50">{c.tipo}: {row.area}</p>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <span className={`px-3 py-1 text-xs font-semibold ${STATUS_STYLES[row.status] || STATUS_STYLES.submetida}`}>{c.status[row.status] || row.status}</span>
                  {row.selo_tecnocrata && <SeloMini label={c.selo} />}
                </div>
              </div>

              <ol className="mt-5 grid grid-cols-3 gap-2" aria-label={c.historico}>
                {c.passos.map((passo, i) => {
                  const feito = i <= actual
                  const rejeit = row.status === 'rejeitada' && i === 2
                  return (
                    <li key={passo}>
                      <span className={`block h-1.5 ${rejeit ? 'bg-red-500' : feito ? 'bg-brand text-night' : 'bg-line'}`} />
                      <span className={`mt-1.5 block text-[11px] ${feito ? 'text-ink/75' : 'text-ink/40'}`}>{i === 2 && feito ? c.status[row.status] : passo}</span>
                    </li>
                  )
                })}
              </ol>
              {row.status === 'rejeitada' && <p className="mt-3 text-xs text-red-600">{c.rejeitada}</p>}

              {row.admin_nota && (
                <div className="mt-4 border-l-2 border-brand bg-brand/10 px-4 py-3">
                  <p className="font-mono text-[10px] tracking-[0.12em] text-ink/60 uppercase">{c.recado} · {data(row.avaliado_em, lang)}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink/85">{row.admin_nota}</p>
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-4 text-xs">
                <span className="text-ink/50">{c.enviadaEm} {data(row.created_at, lang)}</span>
                {historico.length > 0 && (
                  <button type="button" onClick={() => setAberta(aberta === row.referencia ? null : row.referencia)} aria-expanded={aberta === row.referencia} className="font-semibold underline underline-offset-2">
                    {c.historico} ({historico.length})
                  </button>
                )}
                <button type="button" onClick={() => comprovativo(row)} disabled={pdf === row.referencia} className="font-semibold underline underline-offset-2 disabled:opacity-50">
                  {pdf === row.referencia ? '…' : c.pdf}
                </button>
                <button type="button" onClick={() => onPerguntar(row.referencia)} className="font-semibold underline underline-offset-2">{c.perguntar}</button>
              </div>
            </div>

            {aberta === row.referencia && (
              <ol className="border-t border-line bg-paper px-5 py-4 sm:px-6">
                {historico.map((h, i) => (
                  <li key={i} className="relative border-l border-line pb-4 pl-5 last:pb-0">
                    <span className={`absolute top-1 -left-[5px] h-2.5 w-2.5 ${h.status === 'aprovada' ? 'bg-ok' : h.status === 'rejeitada' ? 'bg-red-500' : 'bg-brand text-night'}`} />
                    <p className="text-sm font-semibold">
                      {c.eventos[h.evento] || h.evento}{h.status && h.evento !== 'nota' ? ` — ${c.status[h.status] || h.status}` : ''}
                    </p>
                    <p className="text-xs text-ink/50">{data(h.criado_em, lang, true)} · {c.autores[h.autor_tipo] || h.autor_tipo} · {c.versao} {h.versao}</p>
                    {h.nota && <p className="mt-1 text-xs text-ink/70">“{h.nota}”</p>}
                  </li>
                ))}
              </ol>
            )}
          </li>
        )
      })}
    </ul>
  )
}

// ── Mensagens directas ──
function Mensagens({ c, lang, candidaturas, referenciaInicial }) {
  const [lista, setLista] = useState(null)
  const [texto, setTexto] = useState('')
  const [ref, setRef] = useState(referenciaInicial || '')
  const [estado, setEstado] = useState('')
  const [erro, setErro] = useState('')
  const fim = useRef(null)

  const carregar = useCallback(() => conta.mensagens().then((r) => { setLista(r.mensagens); actualizarContadores() }).catch((e) => { setErro(e.message); setLista((l) => l || []) }), [])
  useEffect(() => {
    carregar()
    const i = setInterval(() => document.visibilityState === 'visible' && carregar(), 8000)
    return () => clearInterval(i)
  }, [carregar])
  useEffect(() => { setRef(referenciaInicial || '') }, [referenciaInicial])
  useEffect(() => { fim.current?.scrollIntoView({ block: 'end' }) }, [lista])

  async function enviar(e) {
    e.preventDefault()
    if (!texto.trim()) return
    setEstado('a_enviar')
    setErro('')
    try {
      const r = await conta.enviarMensagem(texto.trim(), ref || null)
      setLista((l) => [...(l || []), r.mensagem])
      setTexto('')
    } catch (err) {
      setErro(err.message)
    } finally {
      setEstado('')
    }
  }

  return (
    <div className="flex h-[560px] flex-col border border-line bg-surface">
      <div className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-5">
        {lista === null && <p className="text-sm text-ink/50">{c.aCarregar}</p>}
        {lista?.length === 0 && <Vazio icone={ICONES.mensagens} titulo={c.msgVazio} texto={c.msgVazioTexto} />}
        {lista?.map((m) => {
          const minha = m.autor_tipo === 'utilizador'
          return (
            <div key={m.id} className={`flex ${minha ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[85%] px-4 py-2.5 ${minha ? 'bg-ink text-paper' : 'border border-line bg-paper'}`}>
                <p className={`font-mono text-[10px] tracking-[0.1em] uppercase ${minha ? 'text-paper/60' : 'text-ink/50'}`}>
                  {minha ? c.tu : m.autor_nome || c.equipa}{m.referencia ? ` · ${m.referencia}` : ''}
                </p>
                <div className="mt-1 text-sm leading-relaxed whitespace-pre-wrap">{minha ? m.conteudo : <MarkdownSimples texto={m.conteudo} />}</div>
                <p className={`mt-1 text-[10px] ${minha ? 'text-paper/50' : 'text-ink/40'}`}>{data(m.criado_em, lang, true)}{minha && m.lida_admin ? ` · ${c.lida}` : ''}</p>
              </div>
            </div>
          )
        })}
        <div ref={fim} />
      </div>
      <form onSubmit={enviar} className="space-y-2 border-t border-line p-3">
        {candidaturas.length > 0 && (
          <label className="flex items-center gap-2 text-xs text-ink/60">
            {c.msgSobre}
            <select value={ref} onChange={(e) => setRef(e.target.value)} className="min-h-8 border border-line bg-surface px-2 text-xs">
              <option value="">{c.msgNenhuma}</option>
              {candidaturas.map((cand) => <option key={cand.referencia} value={cand.referencia}>{cand.referencia} · {cand.projecto}</option>)}
            </select>
          </label>
        )}
        <div className="flex items-end gap-2">
          <textarea rows={2} maxLength={3000} value={texto} onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) enviar(e) }} placeholder={c.msgEscreve} aria-label={c.msgEscreve} className="flex-1 resize-none border border-line bg-paper px-3 py-2.5 text-sm focus:border-ink focus:outline-none" />
          <button type="submit" disabled={!texto.trim() || estado === 'a_enviar'} className="min-h-11 bg-ink px-5 text-sm font-semibold text-paper hover:bg-brand hover:text-night disabled:opacity-40">{estado === 'a_enviar' ? '…' : c.msgEnviar}</button>
        </div>
        {erro && <p className="text-xs text-red-600" role="alert">{erro}</p>}
      </form>
    </div>
  )
}

// ── Notificações ──
function Notificacoes({ c, lang }) {
  const [lista, setLista] = useState(null)
  const [erro, setErro] = useState('')
  useEffect(() => { conta.notificacoes().then((r) => setLista(r.notificacoes)).catch((e) => { setErro(e.message); setLista([]) }) }, [])

  async function marcar(ids) {
    await conta.marcarLidas(ids).catch(() => {})
    setLista((l) => l.map((n) => (!ids || ids.includes(n.id) ? { ...n, lida: true } : n)))
    actualizarContadores()
  }

  if (lista === null) return <p className="text-sm text-ink/50">{c.aCarregar}</p>
  if (!lista.length) return <Vazio icone={ICONES.notificacoes} titulo={c.notVazio} texto={erro || c.notVazioTexto} />
  const porLer = lista.some((n) => !n.lida)
  return (
    <div className="border border-line bg-surface">
      {porLer && (
        <div className="flex justify-end border-b border-line px-4 py-2.5">
          <button type="button" onClick={() => marcar(null)} className="font-mono text-[10px] tracking-[0.1em] uppercase underline underline-offset-2">{c.marcarTodas}</button>
        </div>
      )}
      <ul className="divide-y divide-line">
        {lista.map((n) => (
          <li key={n.id} className={`flex gap-3 px-4 py-4 ${n.lida ? '' : 'bg-brand/5'}`}>
            <span className={`mt-1.5 h-2 w-2 shrink-0 ${n.lida ? 'bg-line' : 'bg-brand text-night'}`} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className={`text-sm ${n.lida ? 'font-medium' : 'font-semibold'}`}>{n.titulo}</p>
              {n.corpo && <p className="mt-0.5 text-sm text-ink/65">{n.corpo}</p>}
              <p className="mt-1 text-[11px] text-ink/45">{data(n.criado_em, lang, true)}</p>
            </div>
            {n.link && (
              <Link to={n.link} onClick={() => !n.lida && marcar([n.id])} className="shrink-0 self-center font-mono text-[10px] tracking-[0.1em] uppercase underline underline-offset-2">{c.abrir}</Link>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

// ── Dados de contacto ──
function DadosPerfil({ c, perfil, nome, email, onGuardado }) {
  const [f, setF] = useState(() => ({
    nome: perfil?.nome || nome || '', whatsapp: perfil?.whatsapp || '', telefone: perfil?.telefone || '',
    municipio: perfil?.municipio || '', bio: perfil?.bio || '', contacto_preferido: perfil?.contacto_preferido || 'email',
    aceita_notificacoes: perfil?.aceita_notificacoes ?? true,
  }))
  const [estado, setEstado] = useState('')
  const [erro, setErro] = useState('')
  const set = (k, v) => { setF((x) => ({ ...x, [k]: v })); setEstado('') }

  async function guardar(e) {
    e.preventDefault()
    setEstado('a_guardar')
    setErro('')
    try {
      const r = await conta.guardarPerfil(f)
      onGuardado(r.perfil)
      setEstado('ok')
    } catch (err) {
      setErro(err.message)
      setEstado('')
    }
  }

  return (
    <form onSubmit={guardar} className="border border-line bg-surface p-5 sm:p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block"><span className="mb-1.5 block text-sm font-semibold text-ink/80">{c.nome}</span><input className={INPUT} value={f.nome} onChange={(e) => set('nome', e.target.value)} maxLength={120} /></label>
        <label className="block"><span className="mb-1.5 block text-sm font-semibold text-ink/80">{c.email}</span><input className={`${INPUT} opacity-60`} value={email} disabled /></label>
        <label className="block"><span className="mb-1.5 block text-sm font-semibold text-ink/80">{c.whatsapp}</span><input className={INPUT} type="tel" value={f.whatsapp} onChange={(e) => set('whatsapp', e.target.value)} placeholder="+244 900 000 000" /></label>
        <label className="block"><span className="mb-1.5 block text-sm font-semibold text-ink/80">{c.telefone}</span><input className={INPUT} type="tel" value={f.telefone} onChange={(e) => set('telefone', e.target.value)} /></label>
        <label className="block sm:col-span-2"><span className="mb-1.5 block text-sm font-semibold text-ink/80">{c.municipio}</span>
          <select className={INPUT} value={f.municipio} onChange={(e) => set('municipio', e.target.value)}><option value="">{c.escolhe}</option>{MUNICIPIOS.map((m) => <option key={m}>{m}</option>)}</select>
        </label>
        <label className="block sm:col-span-2"><span className="mb-1.5 block text-sm font-semibold text-ink/80">{c.bio}</span><textarea rows={3} maxLength={600} className={`${INPUT} py-2.5`} value={f.bio} onChange={(e) => set('bio', e.target.value)} /></label>
      </div>
      <fieldset className="mt-5">
        <legend className="mb-2 text-sm font-semibold text-ink/80">{c.contacto}</legend>
        <div className="flex flex-wrap gap-2">
          {Object.entries(c.contactos).map(([v, l]) => (
            <label key={v} className={`flex min-h-10 cursor-pointer items-center gap-2 border px-3.5 text-sm ${f.contacto_preferido === v ? 'border-ink bg-ink text-paper' : 'border-line'}`}>
              <input type="radio" name="contacto" value={v} checked={f.contacto_preferido === v} onChange={() => set('contacto_preferido', v)} className="sr-only" />{l}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="mt-5 flex items-center gap-3 text-sm text-ink/75">
        <input type="checkbox" checked={f.aceita_notificacoes} onChange={(e) => set('aceita_notificacoes', e.target.checked)} className="h-5 w-5 accent-brand" />{c.aceitaNotif}
      </label>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button type="submit" disabled={estado === 'a_guardar'} className="min-h-11 bg-ink px-6 text-sm font-semibold text-paper hover:bg-brand hover:text-night disabled:opacity-50">{estado === 'a_guardar' ? c.aGuardar : c.guardar}</button>
        {estado === 'ok' && <span className="text-sm font-semibold text-ok" role="status">{c.guardado}</span>}
        {erro && <span className="text-sm text-red-600" role="alert">{erro}</span>}
      </div>
    </form>
  )
}

// ── Perfil público ──
function PerfilPublico({ c, perfil, userId, onGuardado }) {
  const [activo, setActivo] = useState(Boolean(perfil?.perfil_publico))
  const [campos, setCampos] = useState(perfil?.campos_publicos || ['municipio', 'projectos_aprovados'])
  const [estado, setEstado] = useState('')
  const [erro, setErro] = useState('')
  const [copiado, setCopiado] = useState(false)
  const link = `${window.location.origin}/p/${userId}`

  async function guardar() {
    setEstado('a_guardar')
    setErro('')
    try {
      const r = await conta.guardarPerfil({ perfil_publico: activo, campos_publicos: campos })
      onGuardado(r.perfil)
      setEstado('ok')
    } catch (e) {
      setErro(e.message)
      setEstado('')
    }
  }

  return (
    <div className="border border-line bg-surface p-5 sm:p-6">
      <button type="button" onClick={() => { setActivo(!activo); setEstado('') }} aria-pressed={activo} className="flex w-full items-start justify-between gap-4 text-left">
        <span>
          <span className="block text-base font-semibold">{c.publicoTitulo}</span>
          <span className="mt-1 block text-sm text-ink/60">{c.publicoTexto}</span>
        </span>
        <span className={`relative mt-1 h-7 w-12 shrink-0 border transition-colors ${activo ? 'border-ink bg-brand text-night' : 'border-line bg-paper'}`}>
          <span className={`absolute top-0.5 h-5.5 w-5.5 bg-ink transition-all ${activo ? 'left-5.5' : 'left-0.5'}`} />
        </span>
      </button>
      <fieldset disabled={!activo} className={`mt-5 space-y-2 border-t border-line pt-5 ${activo ? '' : 'opacity-45'}`}>
        {Object.entries(c.publicoCampos).map(([k, l]) => (
          <label key={k} className="flex items-center gap-3 text-sm">
            <input type="checkbox" className="h-5 w-5 accent-brand" checked={k === 'nome' || campos.includes(k)} disabled={k === 'nome'} onChange={(e) => setCampos((x) => (e.target.checked ? [...x, k] : x.filter((y) => y !== k)))} />
            {l}
          </label>
        ))}
      </fieldset>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button type="button" onClick={guardar} disabled={estado === 'a_guardar'} className="min-h-11 bg-ink px-6 text-sm font-semibold text-paper hover:bg-brand hover:text-night disabled:opacity-50">{estado === 'a_guardar' ? c.aGuardar : c.guardar}</button>
        {estado === 'ok' && <span className="text-sm font-semibold text-ok" role="status">{c.guardado}</span>}
        {erro && <span className="text-sm text-red-600">{erro}</span>}
      </div>
      {perfil?.perfil_publico && (
        <div className="mt-5 flex flex-wrap items-center gap-2 border border-line bg-paper p-3 text-sm">
          <span className="font-mono text-[10px] tracking-[0.1em] text-ink/50 uppercase">{c.publicoLink}</span>
          <Link to={`/p/${userId}`} className="min-w-0 flex-1 truncate font-semibold underline underline-offset-2">{link}</Link>
          <button type="button" onClick={() => navigator.clipboard?.writeText(link).then(() => { setCopiado(true); setTimeout(() => setCopiado(false), 2000) })} className="font-mono text-[10px] tracking-[0.1em] uppercase">{copiado ? c.copiado : c.copiar}</button>
        </div>
      )}
    </div>
  )
}

export default function Perfil() {
  const { lang } = useIdioma()
  const c = T[lang]
  useSeo({ titulo: c.seo, caminho: '/perfil', noindex: true, tipoPagina: 'perfil', lang })
  const { user, loading, signOut } = useAuth()
  const [params, setParams] = useSearchParams()
  const aba = ABAS.includes(params.get('aba')) ? params.get('aba') : 'candidaturas'
  const [resumo, setResumo] = useState(null)
  const [erro, setErro] = useState('')
  const [avatarErro, setAvatarErro] = useState('')
  const [avatarLocal, setAvatarLocal] = useState('')
  const [refMensagem, setRefMensagem] = useState('')
  const avatarRef = useRef(null)

  const carregar = useCallback(async () => {
    setErro('')
    try {
      setResumo(await conta.resumo())
    } catch (e) {
      // Sem o servidor (ex.: migração pendente) mostra pelo menos as candidaturas
      const { rows } = await fetchCandidaturas(user.id)
      setResumo({ candidaturas: rows, perfil: null, nome: user.user_metadata?.nome || user.email, email: user.email, contadores: { mensagens: 0, notificacoes: 0 } })
      setErro(e.message)
    }
  }, [user])

  useEffect(() => { if (user) carregar() }, [user, carregar])

  const nome = resumo?.nome || user?.user_metadata?.nome || user?.email || ''
  const iniciais = useMemo(() => nome.split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase(), [nome])

  function mudarAba(id) {
    const p = new URLSearchParams(params)
    p.set('aba', id)
    setParams(p, { replace: true })
  }

  async function trocarAvatar(file) {
    if (!file || !user) return
    setAvatarErro('')
    if (!file.type.startsWith('image/')) return setAvatarErro(c.erroFotoTipo)
    const caminho = `${user.id}/avatar.jpg`
    const { error } = await supabase.storage.from('perfis').upload(caminho, file, { upsert: true, contentType: file.type })
    if (error) return setAvatarErro(c.erroFoto)
    await supabase.from('perfis').upsert({ user_id: user.id, nome: resumo?.perfil?.nome || user.user_metadata?.nome || null, foto_path: caminho })
    setAvatarLocal(URL.createObjectURL(file))
  }

  if (loading) return null
  if (!user) return <Navigate to="/entrar?voltar=/perfil" replace />

  const contadores = resumo?.contadores || { mensagens: 0, notificacoes: 0 }
  const candidaturas = resumo?.candidaturas || []
  const avatar = avatarLocal || resumo?.perfil?.foto_url

  return (
    <section className="mx-auto max-w-5xl px-5 py-10 sm:px-8 sm:py-14">
      <Link to="/" className="text-sm font-semibold text-ink/60 hover:text-ink">{c.inicio}</Link>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-5 border-b border-line pb-8">
        <div className="flex items-center gap-4">
          <div className="relative">
            <span className="redondo flex h-18 w-18 items-center justify-center overflow-hidden bg-night font-display text-xl font-bold text-brand sm:h-20 sm:w-20">
              {avatar ? <img src={avatar} alt="" className="h-full w-full object-cover" /> : iniciais}
            </span>
            <input ref={avatarRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => trocarAvatar(e.target.files?.[0])} disabled={!isSupabaseConfigured} />
            <button type="button" onClick={() => avatarRef.current?.click()} aria-label={c.alterarFoto} className="redondo absolute -right-1 -bottom-1 flex h-8 w-8 items-center justify-center border border-line bg-surface text-sm shadow-sm">✎</button>
          </div>
          <div className="min-w-0">
            <p className="section-label text-brand-deep">{c.label}</p>
            <h1 className="mt-1.5 truncate text-2xl font-bold tracking-[-0.03em] sm:text-3xl">{nome}</h1>
            <p className="mt-0.5 truncate text-sm text-ink/60">{user.email}</p>
            {avatarErro && <p className="mt-1 text-xs text-red-600">{avatarErro}</p>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/tecnocrata" className="inline-flex min-h-11 items-center gap-2 bg-brand px-4 text-sm font-semibold text-night">{c.comTecnocrata}</Link>
          <Link to="/candidatura" className="inline-flex min-h-11 items-center border border-ink/25 px-4 text-sm font-semibold hover:border-ink">{c.nova}</Link>
          <button type="button" onClick={signOut} className="min-h-11 px-3 text-sm font-semibold text-ink/60 hover:text-ink">{c.sair}</button>
        </div>
      </div>

      <nav className="-mx-5 mt-6 flex gap-1 overflow-x-auto border-b border-line px-5 sm:mx-0 sm:px-0" role="tablist" aria-label={c.label}>
        {ABAS.map((id) => {
          const n = id === 'mensagens' ? contadores.mensagens : id === 'notificacoes' ? contadores.notificacoes : id === 'candidaturas' ? candidaturas.length : 0
          const activa = aba === id
          return (
            <button key={id} type="button" role="tab" aria-selected={activa} onClick={() => mudarAba(id)} className={`relative flex min-h-12 shrink-0 items-center gap-2 px-3.5 text-sm font-medium transition-colors ${activa ? 'text-ink' : 'text-ink/50 hover:text-ink'}`}>
              <Icone d={ICONES[id]} className={`h-4 w-4 ${activa ? 'text-brand-deep' : ''}`} />
              {c.abas[id]}
              {n > 0 && <span className={`min-w-5 px-1.5 py-0.5 text-center font-mono text-[10px] font-bold ${id === 'candidaturas' ? 'bg-ink/10 text-ink/70' : 'bg-brand text-night'}`}>{n}</span>}
              {activa && <span className="absolute inset-x-2 -bottom-px h-0.5 bg-ink" />}
            </button>
          )
        })}
      </nav>

      {erro && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border border-amber-300 bg-amber-500/10 px-4 py-3 text-sm" role="alert">
          <span>{erro}</span>
          <button type="button" onClick={carregar} className="font-semibold underline">{c.tentar}</button>
        </div>
      )}

      <div className="mt-6">
        {!resumo ? (
          <div className="space-y-3" aria-busy="true">{[0, 1].map((i) => <div key={i} className="h-40 animate-pulse border border-line bg-surface" />)}</div>
        ) : aba === 'candidaturas' ? (
          <Candidaturas rows={candidaturas} c={c} lang={lang} nome={nome} email={user.email} onPerguntar={(ref) => { setRefMensagem(ref); mudarAba('mensagens') }} />
        ) : aba === 'mensagens' ? (
          <Mensagens c={c} lang={lang} candidaturas={candidaturas} referenciaInicial={refMensagem} />
        ) : aba === 'notificacoes' ? (
          <Notificacoes c={c} lang={lang} />
        ) : aba === 'perfil' ? (
          <DadosPerfil c={c} perfil={resumo.perfil} nome={nome} email={user.email} onGuardado={(p) => setResumo((r) => ({ ...r, perfil: p, nome: p.nome || r.nome }))} />
        ) : (
          <PerfilPublico c={c} perfil={resumo.perfil} userId={user.id} onGuardado={(p) => setResumo((r) => ({ ...r, perfil: p }))} />
        )}
      </div>

      <p className="mt-10 border-t border-line pt-6 text-sm text-ink/65">
        {c.duvidas}{' '}
        <a href={whatsappUrl(lang)} target="_blank" rel="noreferrer" className="font-semibold text-ink underline underline-offset-2">{c.falarWhatsapp}</a>.
      </p>
    </section>
  )
}
