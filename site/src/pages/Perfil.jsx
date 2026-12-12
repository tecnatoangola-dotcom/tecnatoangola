import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import MarkdownSimples from '../components/MarkdownSimples.jsx'
import { whatsappUrl } from '../constants.js'
import { fetchCandidaturas } from '../lib/candidaturas.js'
import { actualizarContadores, conta } from '../lib/conta.js'
import { useAuth } from '../lib/authContext.js'
import { MUNICIPIOS } from '../lib/regrasCandidatura.js'
import { isSupabaseConfigured, supabase } from '../lib/supabase.js'
import { useSeo } from '../lib/seo.jsx'
import { tempoRealActivo, useTempoReal } from '../lib/tempoReal.js'
import { useIdioma } from '../i18n/idioma.jsx'

const NOME_IA = 'Assistente TECNATO · IA'

const T = {
  pt: {
    seo: 'O meu perfil', inicio: '← Início', label: 'O meu perfil', sair: 'Terminar sessão', alterarFoto: 'Alterar foto de perfil',
    abas: { candidaturas: 'Candidaturas', mensagens: 'Mensagens', notificacoes: 'Notificações', perfil: 'Dados e contacto', publico: 'Perfil público' },
    stats: { candidaturas: 'Candidaturas', aprovadas: 'Aprovadas', mensagens: 'Mensagens por ler' },
    publicoActivo: 'Perfil público activo', publicoInactivo: 'Perfil privado',
    nova: '+ Nova candidatura', comTecnocrata: 'Candidatar com a Tecnocrata',
    aCarregar: 'A carregar…', vazioCand: 'Ainda não tens candidaturas.', vazioCandTexto: 'Envia o vídeo da tua equipa e acompanha aqui o estado, as versões e as notas da equipa — tudo em tempo real.',
    apresentar: 'Apresentar o meu projecto',
    passos: ['Enviada', 'Em verificação', 'Decisão'],
    banner: {
      submetida: ['Candidatura recebida', 'A equipa TECNATO vai começar a análise. Avisamos-te aqui e nas notificações assim que o estado mudar.'],
      em_verificacao: ['Em análise pela equipa', 'O teu projecto está a ser avaliado. Não precisas de fazer nada — recebes a decisão aqui, na hora.'],
      aprovada: ['Parabéns — projecto aprovado! 🎉', 'O teu projecto foi seleccionado pelo TECNATO. Torna o teu perfil público para mostrares o projecto a toda a gente.'],
      rejeitada: ['Não seleccionado nesta fase', 'Obrigado por participares. Podes perguntar à equipa o que melhorar e candidatar-te de novo.'],
    },
    tornarPublico: 'Tornar o meu perfil público', verNaVotacao: 'Ver na votação',
    enviadaEm: 'Enviada em', versao: 'Versão', historico: 'Histórico', recado: 'Nota da equipa TECNATO', selo: 'Selo Tecnocrata', area: 'Área',
    pdf: 'Comprovativo PDF', perguntar: 'Perguntar à equipa',
    eventos: { criada: 'Candidatura criada', estado: 'Estado alterado', nota: 'Nota da equipa', edicao: 'Dados editados' },
    autores: { utilizador: 'tu', admin: 'equipa TECNATO', tecnocrata: 'Tecnocrata', sistema: 'sistema' },
    status: { submetida: 'Enviada', em_verificacao: 'Em verificação', aprovada: 'Aprovada', rejeitada: 'Não seleccionada' },
    msgTitulo: 'Equipa TECNATO', msgSub: 'Respondemos aqui. As mensagens chegam na hora.', msgIa: 'A primeira resposta pode vir do assistente IA; a equipa lê tudo.',
    msgVazio: 'Ainda não há mensagens.', msgVazioTexto: 'Escreve à equipa TECNATO — respondemos aqui e avisamos-te nas notificações.',
    msgEscreve: 'Escreve a tua mensagem…', msgEnviar: 'Enviar', msgSobre: 'Sobre', msgNenhuma: 'Geral', equipa: 'Equipa TECNATO', tu: 'Tu', lida: 'lida',
    aEscrever: 'A escrever…', iaEtiqueta: 'Assistente · IA', aoVivo: 'ao vivo',
    notVazio: 'Sem notificações.', notVazioTexto: 'Quando a tua candidatura mudar de estado ou receberes uma mensagem, aparece aqui na hora.', marcarTodas: 'Marcar todas como lidas', abrir: 'Abrir',
    hoje: 'Hoje', anteriores: 'Anteriores',
    nome: 'Nome', email: 'Email', whatsapp: 'WhatsApp', telefone: 'Telefone', municipio: 'Município', bio: 'Sobre ti', bioDica: 'Conta em 2 ou 3 frases quem és e o que fazes. Aparece no teu perfil público.', contacto: 'Como preferes ser contactado?',
    contactos: { email: 'Email', whatsapp: 'WhatsApp', plataforma: 'Mensagens na plataforma' },
    aceitaNotif: 'Receber notificações sobre candidaturas e mensagens', guardar: 'Guardar alterações', aGuardar: 'A guardar…', guardado: 'Alterações guardadas ✓',
    publicoTitulo: 'Mostrar o meu perfil no site', publicoTexto: 'Escolhe o que outras pessoas podem ver. Nada é público sem a tua autorização.',
    publicoCampos: { foto: 'Foto de perfil', municipio: 'Município', bio: 'Sobre ti', projectos_aprovados: 'Projectos aprovados', whatsapp: 'Botão de WhatsApp' },
    publicoNome: 'O teu nome aparece sempre quando o perfil é público.',
    publicoLink: 'Link do teu perfil', copiar: 'Copiar link', copiado: 'Copiado ✓', abrirPerfil: 'Abrir perfil', partilharWa: 'Partilhar no WhatsApp',
    preVisualizacao: 'Pré-visualização', guardarParaLink: 'Liga o perfil público e guarda para obteres o link.',
    duvidas: 'Preferes falar directamente?', falarWhatsapp: 'Fala connosco por WhatsApp', erroFoto: 'Não foi possível enviar a foto.', erroFotoTipo: 'Escolhe uma imagem.',
    tentar: 'Tentar de novo', locale: 'pt-PT', escolhe: 'Escolhe…',
  },
  en: {
    seo: 'My profile', inicio: '← Home', label: 'My profile', sair: 'Sign out', alterarFoto: 'Change profile photo',
    abas: { candidaturas: 'Applications', mensagens: 'Messages', notificacoes: 'Notifications', perfil: 'Details & contact', publico: 'Public profile' },
    stats: { candidaturas: 'Applications', aprovadas: 'Approved', mensagens: 'Unread messages' },
    publicoActivo: 'Public profile on', publicoInactivo: 'Private profile',
    nova: '+ New application', comTecnocrata: 'Apply with Tecnocrata',
    aCarregar: 'Loading…', vazioCand: 'You have no applications yet.', vazioCandTexto: "Submit your team's video and follow its status, versions and team notes here — live.",
    apresentar: 'Present my project',
    passos: ['Submitted', 'Under review', 'Decision'],
    banner: {
      submetida: ['Application received', 'The TECNATO team will start reviewing it. We will let you know here and in notifications when the status changes.'],
      em_verificacao: ['Under review', 'Your project is being evaluated. You do not need to do anything — the decision shows up here, live.'],
      aprovada: ['Congratulations — approved! 🎉', 'Your project was selected by TECNATO. Make your profile public to show it to everyone.'],
      rejeitada: ['Not selected at this stage', 'Thank you for taking part. Ask the team what to improve and apply again.'],
    },
    tornarPublico: 'Make my profile public', verNaVotacao: 'See in the vote',
    enviadaEm: 'Submitted on', versao: 'Version', historico: 'History', recado: 'Note from the TECNATO team', selo: 'Tecnocrata seal', area: 'Field',
    pdf: 'PDF receipt', perguntar: 'Ask the team',
    eventos: { criada: 'Application created', estado: 'Status changed', nota: 'Team note', edicao: 'Details edited' },
    autores: { utilizador: 'you', admin: 'TECNATO team', tecnocrata: 'Tecnocrata', sistema: 'system' },
    status: { submetida: 'Submitted', em_verificacao: 'Under review', aprovada: 'Approved', rejeitada: 'Not selected' },
    msgTitulo: 'TECNATO team', msgSub: 'We reply here. Messages arrive instantly.', msgIa: 'The first reply may come from the AI assistant; the team reads everything.',
    msgVazio: 'No messages yet.', msgVazioTexto: 'Write to the TECNATO team — we reply here and let you know in your notifications.',
    msgEscreve: 'Type your message…', msgEnviar: 'Send', msgSobre: 'About', msgNenhuma: 'General', equipa: 'TECNATO team', tu: 'You', lida: 'read',
    aEscrever: 'Typing…', iaEtiqueta: 'Assistant · AI', aoVivo: 'live',
    notVazio: 'No notifications.', notVazioTexto: 'When your application changes status or you get a message, it shows up here instantly.', marcarTodas: 'Mark all as read', abrir: 'Open',
    hoje: 'Today', anteriores: 'Earlier',
    nome: 'Name', email: 'Email', whatsapp: 'WhatsApp', telefone: 'Phone', municipio: 'Municipality', bio: 'About you', bioDica: 'Say in 2 or 3 sentences who you are and what you do. Shown on your public profile.', contacto: 'How do you prefer to be contacted?',
    contactos: { email: 'Email', whatsapp: 'WhatsApp', plataforma: 'Platform messages' },
    aceitaNotif: 'Get notifications about applications and messages', guardar: 'Save changes', aGuardar: 'Saving…', guardado: 'Changes saved ✓',
    publicoTitulo: 'Show my profile on the site', publicoTexto: 'Choose what other people can see. Nothing is public without your permission.',
    publicoCampos: { foto: 'Profile photo', municipio: 'Municipality', bio: 'About you', projectos_aprovados: 'Approved projects', whatsapp: 'WhatsApp button' },
    publicoNome: 'Your name is always shown when the profile is public.',
    publicoLink: 'Your profile link', copiar: 'Copy link', copiado: 'Copied ✓', abrirPerfil: 'Open profile', partilharWa: 'Share on WhatsApp',
    preVisualizacao: 'Preview', guardarParaLink: 'Turn the public profile on and save to get the link.',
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
  check: 'M5 12l5 5L20 7',
  relogio: 'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
  estrela: 'M12 2l2.9 6.9L22 9.3l-5.5 4.8L18.2 21 12 17.3 5.8 21l1.7-6.9L2 9.3l7.1-.4z',
  x: 'M6 6l12 12M18 6L6 18',
  bot: 'M12 8V4M8 4h8M5 8h14v11H5zM9 13h.01M15 13h.01M9 17h6',
}
const INPUT = 'min-h-11 w-full border border-line bg-surface px-3.5 text-[15px] text-ink placeholder:text-ink/35 focus:border-ink focus:outline-none'
const COR_ESTADO = {
  submetida: { barra: 'bg-ink/30', selo: 'bg-ink/10 text-ink', banner: 'border-line bg-paper', icone: ICONES.check },
  em_verificacao: { barra: 'bg-brand', selo: 'bg-brand text-night', banner: 'border-brand/50 bg-brand/10', icone: ICONES.relogio },
  aprovada: { barra: 'bg-ok', selo: 'bg-ok text-white', banner: 'border-ok/40 bg-ok/10', icone: ICONES.estrela },
  rejeitada: { barra: 'bg-red-500', selo: 'bg-red-500/15 text-red-700 dark:text-red-400', banner: 'border-red-500/30 bg-red-500/[0.06]', icone: ICONES.x },
}

function Icone({ d, className = 'h-4 w-4' }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true"><path d={d} /></svg>
}

function data(iso, lang, comHora = false) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString(T[lang].locale, { day: '2-digit', month: 'short', year: 'numeric', ...(comHora ? { hour: '2-digit', minute: '2-digit' } : {}) })
}
const hora = (iso, lang) => new Date(iso).toLocaleTimeString(T[lang].locale, { hour: '2-digit', minute: '2-digit' })

function Vazio({ icone, titulo, texto, children }) {
  return (
    <div className="flex flex-col items-center border border-dashed border-line bg-surface px-6 py-14 text-center">
      <span className="flex h-14 w-14 items-center justify-center bg-brand/15 text-brand-deep"><Icone d={icone} className="h-6 w-6" /></span>
      <p className="mt-4 text-lg font-semibold tracking-[-0.02em]">{titulo}</p>
      <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-ink/60">{texto}</p>
      {children && <div className="mt-6">{children}</div>}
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

function AoVivo({ c }) {
  const [vivo, setVivo] = useState(tempoRealActivo())
  useTempoReal(() => setVivo(true), ['ligado'])
  if (!vivo) return null
  return <span className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.1em] text-ok uppercase"><span className="redondo h-1.5 w-1.5 animate-pulse bg-ok" />{c.aoVivo}</span>
}

// Datas em que a candidatura chegou a cada passo (a partir do histórico)
function datasDosPassos(row) {
  const h = row.historico || []
  const primeira = (estados) => h.find((x) => estados.includes(x.status))?.criado_em
  return [
    row.created_at,
    primeira(['em_verificacao']) || (['em_verificacao', 'aprovada', 'rejeitada'].includes(row.status) ? primeira(['aprovada', 'rejeitada']) : null),
    ['aprovada', 'rejeitada'].includes(row.status) ? (primeira(['aprovada', 'rejeitada']) || row.avaliado_em) : null,
  ]
}

// ── Candidaturas com estado, passos e histórico ──
function Candidaturas({ rows, c, lang, nome, email, onPerguntar, onIrPublico }) {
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
          <Link to="/candidatura" className="inline-flex min-h-11 items-center border border-ink/25 px-5 text-sm font-semibold hover:border-ink">{c.apresentar}</Link>
        </div>
      </Vazio>
    )
  }

  return (
    <ul className="space-y-5">
      {rows.map((row) => {
        const estado = COR_ESTADO[row.status] ? row.status : 'submetida'
        const cor = COR_ESTADO[estado]
        const ordem = ['submetida', 'em_verificacao', 'aprovada']
        const actual = estado === 'rejeitada' ? 2 : Math.max(0, ordem.indexOf(estado))
        const datas = datasDosPassos(row)
        const historico = row.historico || []
        const [bTitulo, bTexto] = c.banner[estado]
        return (
          <li key={row.referencia} className="overflow-hidden border border-line bg-surface">
            <span className={`block h-1.5 ${cor.barra}`} aria-hidden="true" />
            <div className="p-5 sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-mono text-[11px] tracking-[0.12em] text-ink/45 uppercase">
                    {row.referencia}{row.versao > 1 && <span>· {c.versao} {row.versao}</span>}
                  </p>
                  <h2 className="mt-2 text-2xl leading-tight font-semibold tracking-[-0.03em] sm:text-[28px]">{row.projecto}</h2>
                  <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
                    {row.equipa && <span className="border border-line px-2 py-1 text-ink/70">{row.equipa}</span>}
                    {row.municipio && <span className="border border-line px-2 py-1 text-ink/70">{row.municipio}</span>}
                    {row.area && <span className="border border-line px-2 py-1 text-ink/70">{row.area}</span>}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <span className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold ${cor.selo}`}>
                    <Icone d={cor.icone} className="h-3.5 w-3.5" />{c.status[estado]}
                  </span>
                  {row.selo_tecnocrata && <SeloMini label={c.selo} />}
                </div>
              </div>

              {/* Passos */}
              <ol className="mt-7 grid grid-cols-3" aria-label={c.historico}>
                {c.passos.map((passo, i) => {
                  const feito = i <= actual
                  const corrente = i === actual
                  const rejeit = estado === 'rejeitada' && i === 2
                  const aprov = estado === 'aprovada' && i === 2
                  return (
                    <li key={passo} className="relative">
                      {i > 0 && <span className={`absolute top-4 right-1/2 left-[-50%] h-0.5 ${feito ? (rejeit ? 'bg-red-500' : aprov ? 'bg-ok' : 'bg-ink') : 'bg-line'}`} aria-hidden="true" />}
                      <div className="relative flex flex-col items-center text-center">
                        <span className={`relative flex h-8 w-8 items-center justify-center border-2 text-xs font-bold ${rejeit ? 'border-red-500 bg-red-500 text-white' : aprov ? 'border-ok bg-ok text-white' : feito ? 'border-ink bg-ink text-paper' : 'border-line bg-surface text-ink/35'}`}>
                          {rejeit ? <Icone d={ICONES.x} className="h-3.5 w-3.5" /> : feito && !corrente ? <Icone d={ICONES.check} className="h-3.5 w-3.5" /> : aprov ? <Icone d={ICONES.check} className="h-3.5 w-3.5" /> : i + 1}
                          {corrente && estado === 'em_verificacao' && <span className="absolute -inset-1.5 animate-ping border border-brand/60" aria-hidden="true" />}
                        </span>
                        <span className={`mt-2 text-xs font-semibold sm:text-[13px] ${feito ? 'text-ink' : 'text-ink/40'}`}>{i === 2 && feito ? c.status[estado] : passo}</span>
                        <span className="mt-0.5 font-mono text-[10px] text-ink/45">{datas[i] ? data(datas[i], lang) : '—'}</span>
                      </div>
                    </li>
                  )
                })}
              </ol>

              {/* Mensagem do estado */}
              <div className={`mt-7 flex gap-3 border px-4 py-3.5 ${cor.banner}`}>
                <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center ${cor.selo}`}><Icone d={cor.icone} className="h-4 w-4" /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{bTitulo}</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-ink/70">{bTexto}</p>
                  {estado === 'aprovada' && (
                    <button type="button" onClick={onIrPublico} className="mt-3 inline-flex min-h-10 items-center bg-ink px-4 text-xs font-semibold text-paper hover:bg-brand hover:text-night">{c.tornarPublico}</button>
                  )}
                </div>
              </div>

              {row.admin_nota && (
                <div className="mt-4 border-l-2 border-brand bg-brand/[0.08] px-4 py-3">
                  <p className="font-mono text-[10px] tracking-[0.12em] text-ink/60 uppercase">{c.recado} · {data(row.avaliado_em, lang)}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink/85">{row.admin_nota}</p>
                </div>
              )}

              <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-line pt-5">
                <span className="mr-auto text-xs text-ink/50">{c.enviadaEm} {data(row.created_at, lang)}</span>
                {historico.length > 0 && (
                  <button type="button" onClick={() => setAberta(aberta === row.referencia ? null : row.referencia)} aria-expanded={aberta === row.referencia} className="min-h-9 border border-line px-3 text-xs font-semibold hover:border-ink">
                    {c.historico} ({historico.length}) {aberta === row.referencia ? '▴' : '▾'}
                  </button>
                )}
                <button type="button" onClick={() => comprovativo(row)} disabled={pdf === row.referencia} className="min-h-9 border border-line px-3 text-xs font-semibold hover:border-ink disabled:opacity-50">
                  {pdf === row.referencia ? '…' : c.pdf}
                </button>
                <button type="button" onClick={() => onPerguntar(row.referencia)} className="min-h-9 bg-ink px-3 text-xs font-semibold text-paper hover:bg-brand hover:text-night">{c.perguntar}</button>
              </div>
            </div>

            {aberta === row.referencia && (
              <ol className="border-t border-line bg-paper px-5 py-5 sm:px-7">
                {historico.map((h, i) => (
                  <li key={i} className="relative border-l-2 border-line pb-5 pl-6 last:pb-0">
                    <span className={`absolute top-1 -left-[7px] h-3 w-3 ${h.status === 'aprovada' ? 'bg-ok' : h.status === 'rejeitada' ? 'bg-red-500' : 'bg-brand'}`} />
                    <p className="text-sm font-semibold">
                      {c.eventos[h.evento] || h.evento}{h.status && h.evento !== 'nota' ? ` — ${c.status[h.status] || h.status}` : ''}
                    </p>
                    <p className="text-xs text-ink/50">{data(h.criado_em, lang, true)} · {c.autores[h.autor_tipo] || h.autor_tipo} · {c.versao} {h.versao}</p>
                    {h.nota && <p className="mt-1.5 border-l-2 border-brand/50 pl-3 text-sm text-ink/75">{h.nota}</p>}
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

// ── Mensagens directas (tempo real) ──
function Mensagens({ c, lang, candidaturas, referenciaInicial }) {
  const [lista, setLista] = useState(null)
  const [iaActiva, setIaActiva] = useState(false)
  const [texto, setTexto] = useState('')
  const [ref, setRef] = useState(referenciaInicial || '')
  const [estado, setEstado] = useState('')
  const [aEscrever, setAEscrever] = useState(false)
  const [erro, setErro] = useState('')
  const fim = useRef(null)

  const carregar = useCallback(() => conta.mensagens().then((r) => {
    setLista(r.mensagens)
    setIaActiva(Boolean(r.atendimento_ia))
    actualizarContadores()
  }).catch((e) => { setErro(e.message); setLista((l) => l || []) }), [])

  useTempoReal(() => carregar(), ['mensagem', 'lida'])
  useEffect(() => {
    carregar()
    // Segurança caso o tempo real esteja em baixo
    const i = setInterval(() => document.visibilityState === 'visible' && !tempoRealActivo() && carregar(), 10_000)
    return () => clearInterval(i)
  }, [carregar])
  useEffect(() => { setRef(referenciaInicial || '') }, [referenciaInicial])
  useEffect(() => { fim.current?.scrollIntoView({ block: 'end', behavior: 'smooth' }) }, [lista, aEscrever])

  async function enviar(e) {
    e.preventDefault()
    if (!texto.trim() || estado === 'a_enviar') return
    setEstado('a_enviar')
    setErro('')
    try {
      const r = await conta.enviarMensagem(texto.trim(), ref || null)
      setLista((l) => [...(l || []), r.mensagem])
      setTexto('')
      if (iaActiva) {
        setAEscrever(true)
        conta.respostaIa()
          .then((ia) => { if (ia.respondida) setLista((l) => (l?.some((m) => m.id === ia.mensagem.id) ? l : [...(l || []), ia.mensagem])) })
          .catch(() => {})
          .finally(() => setAEscrever(false))
      }
    } catch (err) {
      setErro(err.message)
    } finally {
      setEstado('')
    }
  }

  return (
    <div className="flex h-[620px] flex-col border border-line bg-surface">
      <header className="flex items-center gap-3 border-b border-line px-4 py-3 sm:px-5">
        <span className="redondo flex h-10 w-10 shrink-0 items-center justify-center bg-night text-brand">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true"><path d="M12 2l2.2 6.1L20 6l-3.4 5.3L22 14l-6.1.9L15 22l-3-5.6L9 22l-.9-7.1L2 14l5.4-2.7L4 6l5.8 2.1z" /></svg>
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{c.msgTitulo}</p>
          <p className="truncate text-xs text-ink/55">{iaActiva ? c.msgIa : c.msgSub}</p>
        </div>
        <AoVivo c={c} />
      </header>
      <div className="flex-1 space-y-3 overflow-y-auto bg-paper/60 p-4 sm:p-5">
        {lista === null && <p className="text-sm text-ink/50">{c.aCarregar}</p>}
        {lista?.length === 0 && <Vazio icone={ICONES.mensagens} titulo={c.msgVazio} texto={c.msgVazioTexto} />}
        {lista?.map((m, i) => {
          const minha = m.autor_tipo === 'utilizador'
          const ia = m.autor_nome === NOME_IA
          const novoDia = i === 0 || new Date(m.criado_em).toDateString() !== new Date(lista[i - 1].criado_em).toDateString()
          return (
            <div key={m.id}>
              {novoDia && <p className="my-3 text-center font-mono text-[10px] tracking-[0.12em] text-ink/40 uppercase">{data(m.criado_em, lang)}</p>}
              <div className={`flex ${minha ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] px-4 py-2.5 ${minha ? 'bg-ink text-paper' : ia ? 'border border-ok/35 bg-ok/[0.07]' : 'border border-line bg-surface'}`}>
                  <p className={`flex items-center gap-1.5 font-mono text-[10px] tracking-[0.1em] uppercase ${minha ? 'text-paper/60' : ia ? 'text-ok' : 'text-ink/50'}`}>
                    {ia && <Icone d={ICONES.bot} className="h-3 w-3" />}
                    {minha ? c.tu : ia ? c.iaEtiqueta : m.autor_nome || c.equipa}{m.referencia ? ` · ${m.referencia}` : ''}
                  </p>
                  <div className="mt-1 text-sm leading-relaxed">{minha ? <p className="whitespace-pre-wrap">{m.conteudo}</p> : <MarkdownSimples texto={m.conteudo} />}</div>
                  <p className={`mt-1 text-[10px] ${minha ? 'text-paper/50' : 'text-ink/40'}`}>{hora(m.criado_em, lang)}{minha && m.lida_admin ? ` · ✓✓ ${c.lida}` : ''}</p>
                </div>
              </div>
            </div>
          )
        })}
        {aEscrever && (
          <div className="flex items-center gap-2 text-xs text-ink/55" role="status">
            <span className="flex gap-1">{[0, 150, 300].map((d) => <span key={d} className="h-1.5 w-1.5 animate-bounce bg-ok" style={{ animationDelay: `${d}ms` }} />)}</span>
            {c.aEscrever}
          </div>
        )}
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

// ── Notificações (tempo real) ──
const ICONE_TIPO = { candidatura: ICONES.candidaturas, mensagem: ICONES.mensagens, tecnocrata: ICONES.estrela, votacao: ICONES.check }

function Notificacoes({ c, lang }) {
  const [lista, setLista] = useState(null)
  const [erro, setErro] = useState('')
  const carregar = useCallback(() => conta.notificacoes().then((r) => setLista(r.notificacoes)).catch((e) => { setErro(e.message); setLista((l) => l || []) }), [])
  useEffect(() => { carregar() }, [carregar])
  useTempoReal(() => carregar())

  async function marcar(ids) {
    await conta.marcarLidas(ids).catch(() => {})
    setLista((l) => l.map((n) => (!ids || ids.includes(n.id) ? { ...n, lida: true } : n)))
    actualizarContadores()
  }

  if (lista === null) return <div className="h-40 animate-pulse border border-line bg-surface" />
  if (!lista.length) return <Vazio icone={ICONES.notificacoes} titulo={c.notVazio} texto={erro || c.notVazioTexto} />
  const porLer = lista.some((n) => !n.lida)
  const hoje = new Date().toDateString()
  const grupos = [[c.hoje, lista.filter((n) => new Date(n.criado_em).toDateString() === hoje)], [c.anteriores, lista.filter((n) => new Date(n.criado_em).toDateString() !== hoje)]].filter(([, l]) => l.length)

  return (
    <div className="border border-line bg-surface">
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
        <AoVivo c={c} />
        {porLer && <button type="button" onClick={() => marcar(null)} className="ml-auto font-mono text-[10px] tracking-[0.1em] uppercase underline underline-offset-2">{c.marcarTodas}</button>}
      </div>
      {grupos.map(([titulo, itens]) => (
        <div key={titulo}>
          <p className="bg-paper px-4 py-2 font-mono text-[10px] tracking-[0.12em] text-ink/50 uppercase">{titulo}</p>
          <ul className="divide-y divide-line">
            {itens.map((n) => (
              <li key={n.id} className={`flex gap-3 px-4 py-4 transition-colors ${n.lida ? '' : 'bg-brand/[0.06]'}`}>
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center ${n.lida ? 'bg-ink/[0.06] text-ink/50' : 'bg-brand text-night'}`}>
                  <Icone d={ICONE_TIPO[n.tipo] || ICONES.notificacoes} className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className={`text-sm ${n.lida ? 'font-medium' : 'font-semibold'}`}>{n.titulo}</p>
                  {n.corpo && <p className="mt-0.5 text-sm text-ink/65">{n.corpo}</p>}
                  <p className="mt-1 text-[11px] text-ink/45">{data(n.criado_em, lang, true)}</p>
                </div>
                {n.link && (
                  <Link to={n.link} onClick={() => !n.lida && marcar([n.id])} className="shrink-0 self-center border border-line px-3 py-1.5 font-mono text-[10px] tracking-[0.1em] uppercase hover:border-ink">{c.abrir}</Link>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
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

  const rotulo = 'mb-1.5 block font-mono text-[10px] tracking-[0.12em] text-ink/55 uppercase'
  return (
    <form onSubmit={guardar} className="border border-line bg-surface">
      <div className="grid gap-5 p-5 sm:grid-cols-2 sm:p-7">
        <label className="block"><span className={rotulo}>{c.nome}</span><input className={INPUT} value={f.nome} onChange={(e) => set('nome', e.target.value)} maxLength={120} /></label>
        <label className="block"><span className={rotulo}>{c.email}</span><input className={`${INPUT} opacity-60`} value={email} disabled /></label>
        <label className="block"><span className={rotulo}>{c.whatsapp}</span><input className={INPUT} type="tel" value={f.whatsapp} onChange={(e) => set('whatsapp', e.target.value)} placeholder="+244 900 000 000" /></label>
        <label className="block"><span className={rotulo}>{c.telefone}</span><input className={INPUT} type="tel" value={f.telefone} onChange={(e) => set('telefone', e.target.value)} /></label>
        <label className="block sm:col-span-2"><span className={rotulo}>{c.municipio}</span>
          <select className={INPUT} value={f.municipio} onChange={(e) => set('municipio', e.target.value)}><option value="">{c.escolhe}</option>{MUNICIPIOS.map((m) => <option key={m}>{m}</option>)}</select>
        </label>
        <label className="block sm:col-span-2"><span className={rotulo}>{c.bio}</span><textarea rows={4} maxLength={600} className={`${INPUT} py-2.5 leading-relaxed`} value={f.bio} onChange={(e) => set('bio', e.target.value)} />
          <span className="mt-1.5 flex justify-between text-xs text-ink/45"><span>{c.bioDica}</span><span className="font-mono">{f.bio.length}/600</span></span>
        </label>
      </div>
      <div className="border-t border-line p-5 sm:p-7">
        <fieldset>
          <legend className={rotulo}>{c.contacto}</legend>
          <div className="flex flex-wrap gap-2">
            {Object.entries(c.contactos).map(([v, l]) => (
              <label key={v} className={`flex min-h-10 cursor-pointer items-center gap-2 border px-3.5 text-sm transition-colors ${f.contacto_preferido === v ? 'border-ink bg-ink text-paper' : 'border-line hover:border-ink'}`}>
                <input type="radio" name="contacto" value={v} checked={f.contacto_preferido === v} onChange={() => set('contacto_preferido', v)} className="sr-only" />{l}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="mt-5 flex items-center gap-3 text-sm text-ink/75">
          <input type="checkbox" checked={f.aceita_notificacoes} onChange={(e) => set('aceita_notificacoes', e.target.checked)} className="h-5 w-5 accent-brand" />{c.aceitaNotif}
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3 border-t border-line bg-paper px-5 py-4 sm:px-7">
        <button type="submit" disabled={estado === 'a_guardar'} className="min-h-11 bg-ink px-6 text-sm font-semibold text-paper hover:bg-brand hover:text-night disabled:opacity-50">{estado === 'a_guardar' ? c.aGuardar : c.guardar}</button>
        {estado === 'ok' && <span className="text-sm font-semibold text-ok" role="status">{c.guardado}</span>}
        {erro && <span className="text-sm text-red-600" role="alert">{erro}</span>}
      </div>
    </form>
  )
}

// ── Perfil público: definições + pré-visualização ──
function Interruptor({ ligado, onClick, rotulo }) {
  return (
    <button type="button" role="switch" aria-checked={ligado} aria-label={rotulo} onClick={onClick} className={`relative h-7 w-12 shrink-0 border transition-colors ${ligado ? 'border-ink bg-brand' : 'border-line bg-paper'}`}>
      <span className={`absolute top-0.5 h-5.5 w-5.5 bg-ink transition-all ${ligado ? 'left-5.5' : 'left-0.5'}`} />
    </button>
  )
}

function PerfilPublico({ c, perfil, nome, avatar, candidaturas, userId, onGuardado }) {
  const [activo, setActivo] = useState(Boolean(perfil?.perfil_publico))
  const [campos, setCampos] = useState(perfil?.campos_publicos || ['foto', 'municipio', 'bio', 'projectos_aprovados'])
  const [estado, setEstado] = useState('')
  const [erro, setErro] = useState('')
  const [copiado, setCopiado] = useState(false)
  const link = `${window.location.origin}/p/${userId}`
  const tem = (k) => campos.includes(k)
  const alternar = (k) => { setCampos((x) => (x.includes(k) ? x.filter((y) => y !== k) : [...x, k])); setEstado('') }
  const aprovados = candidaturas.filter((x) => x.status === 'aprovada')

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

  const iniciais = nome.split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase()
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="border border-line bg-surface">
        <div className="flex items-start justify-between gap-4 p-5 sm:p-7">
          <div>
            <p className="text-lg font-semibold tracking-[-0.02em]">{c.publicoTitulo}</p>
            <p className="mt-1 text-sm text-ink/60">{c.publicoTexto}</p>
          </div>
          <Interruptor ligado={activo} rotulo={c.publicoTitulo} onClick={() => { setActivo(!activo); setEstado('') }} />
        </div>
        <ul className={`divide-y divide-line border-t border-line ${activo ? '' : 'pointer-events-none opacity-45'}`}>
          {Object.entries(c.publicoCampos).map(([k, l]) => (
            <li key={k} className="flex items-center justify-between gap-4 px-5 py-3.5 sm:px-7">
              <span className="text-sm">{l}</span>
              <Interruptor ligado={tem(k)} rotulo={l} onClick={() => alternar(k)} />
            </li>
          ))}
        </ul>
        <p className="border-t border-line px-5 py-3 text-xs text-ink/50 sm:px-7">{c.publicoNome}</p>
        <div className="flex flex-wrap items-center gap-3 border-t border-line bg-paper px-5 py-4 sm:px-7">
          <button type="button" onClick={guardar} disabled={estado === 'a_guardar'} className="min-h-11 bg-ink px-6 text-sm font-semibold text-paper hover:bg-brand hover:text-night disabled:opacity-50">{estado === 'a_guardar' ? c.aGuardar : c.guardar}</button>
          {estado === 'ok' && <span className="text-sm font-semibold text-ok" role="status">{c.guardado}</span>}
          {erro && <span className="text-sm text-red-600">{erro}</span>}
        </div>
      </div>

      <aside className="space-y-4">
        <p className="font-mono text-[10px] tracking-[0.12em] text-ink/50 uppercase">{c.preVisualizacao}</p>
        <div className={`overflow-hidden border border-line bg-night text-white transition-opacity ${activo ? '' : 'opacity-50 grayscale'}`}>
          <div className="technical-grid relative h-16 opacity-30" aria-hidden="true" />
          <div className="-mt-10 px-5 pb-5">
            <span className="redondo flex h-20 w-20 items-center justify-center overflow-hidden border-4 border-night bg-brand text-xl font-bold text-night">
              {tem('foto') && avatar ? <img src={avatar} alt="" className="h-full w-full object-cover" /> : iniciais}
            </span>
            <p className="mt-3 text-xl font-semibold tracking-[-0.03em]">{nome}</p>
            {tem('municipio') && perfil?.municipio && <p className="text-xs text-white/60">{perfil.municipio}, Luanda</p>}
            {tem('bio') && perfil?.bio && <p className="mt-3 line-clamp-3 text-sm text-white/75">{perfil.bio}</p>}
            {tem('projectos_aprovados') && aprovados.length > 0 && (
              <p className="mt-4 inline-flex items-center gap-2 bg-brand px-2.5 py-1 font-mono text-[10px] tracking-[0.1em] text-night uppercase">★ {aprovados.length} {aprovados.length === 1 ? 'projecto aprovado' : 'projectos aprovados'}</p>
            )}
          </div>
        </div>
        {perfil?.perfil_publico ? (
          <div className="border border-line bg-surface p-4">
            <p className="font-mono text-[10px] tracking-[0.12em] text-ink/50 uppercase">{c.publicoLink}</p>
            <p className="mt-1.5 truncate text-sm font-semibold">{link}</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => navigator.clipboard?.writeText(link).then(() => { setCopiado(true); setTimeout(() => setCopiado(false), 2000) })} className="min-h-10 border border-line text-xs font-semibold hover:border-ink">{copiado ? c.copiado : c.copiar}</button>
              <Link to={`/p/${userId}`} className="flex min-h-10 items-center justify-center bg-ink text-xs font-semibold text-paper hover:bg-brand hover:text-night">{c.abrirPerfil}</Link>
              <a href={`https://wa.me/?text=${encodeURIComponent(`${nome} — TECNATO: ${link}`)}`} target="_blank" rel="noopener noreferrer" className="col-span-2 flex min-h-10 items-center justify-center bg-[#25D366] text-xs font-semibold text-night hover:brightness-95">{c.partilharWa}</a>
            </div>
          </div>
        ) : (
          <p className="border border-dashed border-line p-4 text-sm text-ink/55">{c.guardarParaLink}</p>
        )}
      </aside>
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

  const carregar = useCallback(async ({ silencioso = false } = {}) => {
    if (!silencioso) setErro('')
    try {
      setResumo(await conta.resumo())
    } catch (e) {
      if (silencioso) return
      // Sem o servidor (ex.: migração pendente) mostra pelo menos as candidaturas
      const { rows } = await fetchCandidaturas(user.id)
      setResumo({ candidaturas: rows, perfil: null, nome: user.user_metadata?.nome || user.email, email: user.email, contadores: { mensagens: 0, notificacoes: 0 } })
      setErro(e.message)
    }
  }, [user])

  useEffect(() => { if (user) carregar() }, [user, carregar])
  // Estado da candidatura, notas e contadores actualizam-se sozinhos
  useTempoReal(() => carregar({ silencioso: true }), ['candidatura', 'tecnocrata', 'votacao', 'mensagem', 'ligado'])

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
  const aprovadas = candidaturas.filter((x) => x.status === 'aprovada').length
  const avatar = avatarLocal || resumo?.perfil?.foto_url
  const publico = Boolean(resumo?.perfil?.perfil_publico)

  return (
    <>
      {/* Cabeçalho do perfil */}
      <section className="relative isolate overflow-hidden border-b border-line bg-night text-white">
        <div className="technical-grid absolute inset-0 -z-10 opacity-[0.15]" aria-hidden="true" />
        <div className="absolute -top-24 -right-24 -z-10 h-72 w-72 bg-brand/20 blur-3xl" aria-hidden="true" />
        <div className="mx-auto max-w-6xl px-5 pt-8 pb-10 sm:px-8 sm:pt-10">
          <Link to="/" className="font-mono text-[10px] tracking-[0.12em] text-white/60 uppercase hover:text-brand">{c.inicio}</Link>
          <div className="mt-8 flex flex-wrap items-end justify-between gap-6">
            <div className="flex min-w-0 items-center gap-5">
              <div className="relative shrink-0">
                <span className="redondo flex h-24 w-24 items-center justify-center overflow-hidden border-4 border-white/10 bg-brand font-display text-2xl font-bold text-night sm:h-28 sm:w-28">
                  {avatar ? <img src={avatar} alt="" className="h-full w-full object-cover" /> : iniciais}
                </span>
                <input ref={avatarRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => trocarAvatar(e.target.files?.[0])} disabled={!isSupabaseConfigured} />
                <button type="button" onClick={() => avatarRef.current?.click()} aria-label={c.alterarFoto} className="redondo absolute right-0 bottom-0 flex h-9 w-9 items-center justify-center border-2 border-night bg-white text-sm text-night shadow">✎</button>
              </div>
              <div className="min-w-0">
                <p className="section-label text-brand">{c.label}</p>
                <h1 className="mt-2 truncate text-3xl leading-none font-semibold tracking-[-0.05em] sm:text-5xl">{nome}</h1>
                <p className="mt-2 truncate text-sm text-white/60">{user.email}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {resumo?.perfil?.municipio && <span className="border border-white/20 px-2 py-1 font-mono text-[10px] tracking-[0.1em] text-white/75 uppercase">{resumo.perfil.municipio}</span>}
                  <button type="button" onClick={() => mudarAba('publico')} className={`inline-flex items-center gap-1.5 px-2 py-1 font-mono text-[10px] tracking-[0.1em] uppercase ${publico ? 'bg-ok text-white' : 'border border-white/20 text-white/60 hover:text-white'}`}>
                    <span className={`redondo h-1.5 w-1.5 ${publico ? 'bg-white' : 'bg-white/40'}`} />{publico ? c.publicoActivo : c.publicoInactivo}
                  </button>
                </div>
                {avatarErro && <p className="mt-2 text-xs text-red-300">{avatarErro}</p>}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to="/tecnocrata" className="inline-flex min-h-11 items-center gap-2 bg-brand px-4 text-sm font-semibold text-night transition-transform hover:-translate-y-0.5">{c.comTecnocrata}</Link>
              <Link to="/candidatura" className="inline-flex min-h-11 items-center border border-white/30 px-4 text-sm font-semibold hover:border-white">{c.nova}</Link>
              <button type="button" onClick={signOut} className="min-h-11 px-3 text-sm font-semibold text-white/60 hover:text-white">{c.sair}</button>
            </div>
          </div>
          <dl className="mt-9 grid max-w-xl grid-cols-3 border-t border-white/15">
            {[[c.stats.candidaturas, candidaturas.length, 'candidaturas'], [c.stats.aprovadas, aprovadas, 'candidaturas'], [c.stats.mensagens, contadores.mensagens, 'mensagens']].map(([r, v, alvo]) => (
              <button key={r} type="button" onClick={() => mudarAba(alvo)} className="border-r border-white/15 pt-4 pr-4 text-left last:border-r-0 [&:not(:first-child)]:pl-4">
                <dd className="text-3xl font-semibold tracking-[-0.04em]">{resumo ? v : '—'}</dd>
                <dt className="mt-1 font-mono text-[10px] tracking-[0.1em] text-white/50 uppercase">{r}</dt>
              </button>
            ))}
          </dl>
        </div>
      </section>

      {/* Abas */}
      <nav className="sticky top-15 z-20 sm:top-18 border-b border-line bg-paper/95 backdrop-blur" role="tablist" aria-label={c.label}>
        <div className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-5 sm:px-8">
          {ABAS.map((id) => {
            const n = id === 'mensagens' ? contadores.mensagens : id === 'notificacoes' ? contadores.notificacoes : 0
            const activa = aba === id
            return (
              <button key={id} type="button" role="tab" aria-selected={activa} onClick={() => mudarAba(id)} className={`relative flex min-h-14 shrink-0 items-center gap-2 px-3.5 text-sm font-medium transition-colors ${activa ? 'text-ink' : 'text-ink/50 hover:text-ink'}`}>
                <Icone d={ICONES[id]} className={`h-4 w-4 ${activa ? 'text-brand-deep' : ''}`} />
                {c.abas[id]}
                {n > 0 && <span className="min-w-5 bg-brand px-1.5 py-0.5 text-center font-mono text-[10px] font-bold text-night">{n}</span>}
                {activa && <span className="absolute inset-x-2 -bottom-px h-0.5 bg-ink" />}
              </button>
            )
          })}
        </div>
      </nav>

      <section className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-10">
        {erro && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border border-amber-300 bg-amber-500/10 px-4 py-3 text-sm" role="alert">
            <span>{erro}</span>
            <button type="button" onClick={() => carregar()} className="font-semibold underline">{c.tentar}</button>
          </div>
        )}

        {!resumo ? (
          <div className="space-y-3" aria-busy="true">{[0, 1].map((i) => <div key={i} className="h-48 animate-pulse border border-line bg-surface" />)}</div>
        ) : aba === 'candidaturas' ? (
          <Candidaturas rows={candidaturas} c={c} lang={lang} nome={nome} email={user.email} onPerguntar={(ref) => { setRefMensagem(ref); mudarAba('mensagens') }} onIrPublico={() => mudarAba('publico')} />
        ) : aba === 'mensagens' ? (
          <Mensagens c={c} lang={lang} candidaturas={candidaturas} referenciaInicial={refMensagem} />
        ) : aba === 'notificacoes' ? (
          <Notificacoes c={c} lang={lang} />
        ) : aba === 'perfil' ? (
          <DadosPerfil c={c} perfil={resumo.perfil} nome={nome} email={user.email} onGuardado={(p) => setResumo((r) => ({ ...r, perfil: p, nome: p.nome || r.nome }))} />
        ) : (
          <PerfilPublico c={c} perfil={resumo.perfil} nome={nome} avatar={avatar} candidaturas={candidaturas} userId={user.id} onGuardado={(p) => setResumo((r) => ({ ...r, perfil: p }))} />
        )}

        <p className="mt-12 border-t border-line pt-6 text-sm text-ink/65">
          {c.duvidas}{' '}
          <a href={whatsappUrl(lang)} target="_blank" rel="noreferrer" className="font-semibold text-ink underline underline-offset-2">{c.falarWhatsapp}</a>.
        </p>
      </section>
    </>
  )
}
