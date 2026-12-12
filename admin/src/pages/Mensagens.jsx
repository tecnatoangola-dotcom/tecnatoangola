import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowLeft, Bot, CheckCheck, MessagesSquare, Plus, Search, Send, UserRound } from 'lucide-react'
import { api } from '../api.js'
import Markdown from '../components/Markdown.jsx'
import { AvisoMigracao, Botao, CabecalhoPagina, EstadoVazio, INPUT, Modal, formatarData, tempoRelativo, useToast } from '../components/ui.jsx'
import { estadoTempoReal, useTempoReal } from '../lib/tempoReal.js'

const NOME_IA = 'Assistente TECNATO · IA'
const ehIA = (m) => m.autor_tipo === 'admin' && m.autor_nome === NOME_IA

function iniciais(nome) {
  return (nome || '?').split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase()
}

function NovaConversa({ onEscolher, onFechar }) {
  const [users, setUsers] = useState(null)
  const [q, setQ] = useState('')
  useEffect(() => { api('/users').then((r) => setUsers(r.users)).catch(() => setUsers([])) }, [])
  const lista = (users || []).filter((u) => `${u.nome} ${u.email}`.toLowerCase().includes(q.toLowerCase())).slice(0, 50)
  return (
    <Modal aberto lateral={false} largura="max-w-lg" onFechar={onFechar} etiqueta="suporte" titulo="Nova conversa">
      <div className="p-5">
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Procurar utilizador…" className={INPUT} />
        <ul className="mt-3 max-h-[50vh] divide-y divide-line overflow-y-auto border border-line">
          {users === null && <li className="p-4 text-sm text-ink/50">A carregar…</li>}
          {lista.map((u) => (
            <li key={u.id}><button type="button" onClick={() => onEscolher(u)} className="w-full px-4 py-3 text-left hover:bg-paper"><span className="block text-sm font-semibold">{u.nome}</span><span className="block text-xs text-ink/55">{u.email}</span></button></li>
          ))}
        </ul>
      </div>
    </Modal>
  )
}

// Interruptor do atendimento automático por IA
function AtendimentoIA() {
  const toast = useToast()
  const [cfg, setCfg] = useState(null)
  const [busy, setBusy] = useState(false)
  const carregar = useCallback(() => api('/atendimento-ia').then(setCfg).catch(() => setCfg({ ativo: false, pausa_min: 30, erro: true })), [])
  useEffect(() => { carregar() }, [carregar])
  useTempoReal(carregar, ['atendimento_ia'])

  async function mudar(patch) {
    setBusy(true)
    try {
      const r = await api('/atendimento-ia', { method: 'PUT', body: JSON.stringify({ ...cfg, ...patch }) })
      setCfg(r)
      if ('ativo' in patch) toast(r.ativo ? 'Atendimento por IA ligado.' : 'Atendimento por IA desligado — só a equipa responde.')
    } catch (e) {
      toast(e.message, 'erro')
    } finally {
      setBusy(false)
    }
  }

  const ativo = Boolean(cfg?.ativo)
  return (
    <div className={`flex flex-wrap items-center gap-x-5 gap-y-3 border px-4 py-3 ${ativo ? 'border-ok/40 bg-ok/[0.06]' : 'border-line bg-surface'}`}>
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center ${ativo ? 'bg-ok text-white' : 'bg-ink/10 text-ink/50'}`}><Bot size={18} /></span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">Atendimento por IA {ativo ? 'ligado' : 'desligado'}</p>
        <p className="text-xs text-ink/60">
          {ativo
            ? `A IA responde às mensagens dos utilizadores quando nenhum admin respondeu nos últimos ${cfg?.pausa_min || 30} minutos. Responder tu pausa a IA nessa conversa.`
            : 'Só a equipa responde. Liga para a IA dar a primeira resposta enquanto ninguém está disponível.'}
        </p>
      </div>
      {ativo && (
        <label className="flex items-center gap-2 text-xs text-ink/60">
          Pausa após resposta humana
          <select value={cfg?.pausa_min || 30} disabled={busy} onChange={(e) => mudar({ pausa_min: Number(e.target.value) })} className="min-h-9 border border-line bg-surface px-2 text-xs">
            {[15, 30, 60, 120, 240].map((m) => <option key={m} value={m}>{m < 60 ? `${m} min` : `${m / 60} h`}</option>)}
          </select>
        </label>
      )}
      <button
        type="button"
        role="switch"
        aria-checked={ativo}
        disabled={!cfg || busy}
        onClick={() => mudar({ ativo: !ativo })}
        className={`relative h-8 w-14 shrink-0 border transition-colors disabled:opacity-50 ${ativo ? 'border-ok bg-ok' : 'border-line bg-paper'}`}
        aria-label="Ligar ou desligar o atendimento por IA"
      >
        <span className={`absolute top-1 h-5.5 w-5.5 transition-all ${ativo ? 'left-7 bg-white' : 'left-1 bg-ink/40'}`} />
      </button>
    </div>
  )
}

function IndicadorAoVivo() {
  const [estado, setEstado] = useState(estadoTempoReal())
  useEffect(() => {
    const f = (e) => setEstado(e.detail)
    window.addEventListener('tecnato:tempo-real-estado', f)
    return () => window.removeEventListener('tecnato:tempo-real-estado', f)
  }, [])
  const vivo = estado === 'ligado'
  return (
    <span className={`flex items-center gap-1.5 font-mono text-[10px] tracking-[0.08em] uppercase ${vivo ? 'text-ok' : 'text-ink/45'}`} title={vivo ? 'Mensagens chegam na hora' : 'A actualizar automaticamente a cada poucos segundos'}>
      <span className={`h-1.5 w-1.5 ${vivo ? 'animate-pulse bg-ok' : 'bg-ink/30'}`} />{vivo ? 'ao vivo' : 'automático'}
    </span>
  )
}

export default function Mensagens() {
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const [conversas, setConversas] = useState(null)
  const [migracao, setMigracao] = useState(false)
  const [activo, setActivo] = useState(params.get('u') || null)
  const [extra, setExtra] = useState(null) // utilizador sem conversa ainda
  const [mensagens, setMensagens] = useState([])
  const [texto, setTexto] = useState('')
  const [ref, setRef] = useState(params.get('ref') || '')
  const [enviando, setEnviando] = useState(false)
  const [busca, setBusca] = useState('')
  const [nova, setNova] = useState(false)
  const fim = useRef(null)
  const activoRef = useRef(activo)
  useEffect(() => { activoRef.current = activo }, [activo])

  const carregarConversas = useCallback(() => {
    api('/mensagens').then((r) => { setConversas(r.conversas); setMigracao(Boolean(r.migracao_pendente)) }).catch(() => setConversas((c) => c || []))
  }, [])

  const carregarThread = useCallback((id) => {
    if (!id) return
    api(`/mensagens/${id}`).then((r) => {
      if (activoRef.current !== id) return
      setMensagens(r.mensagens)
      window.dispatchEvent(new Event('tecnato:contadores'))
    }).catch(() => {})
  }, [])

  // Tempo real: mensagem nova (de um utilizador, da IA ou de outro admin)
  useTempoReal(() => {
    carregarConversas()
    if (activoRef.current) carregarThread(activoRef.current)
  }, ['mensagem'])

  // Segurança: se o tempo real cair, continua a actualizar sozinho
  useEffect(() => {
    carregarConversas()
    const i = setInterval(() => document.visibilityState === 'visible' && carregarConversas(), 15_000)
    return () => clearInterval(i)
  }, [carregarConversas])

  useEffect(() => {
    if (!activo) return undefined
    carregarThread(activo)
    const i = setInterval(() => document.visibilityState === 'visible' && estadoTempoReal() !== 'ligado' && carregarThread(activo), 5000)
    return () => clearInterval(i)
  }, [activo, carregarThread])

  useEffect(() => { fim.current?.scrollIntoView({ block: 'end' }) }, [mensagens.length])

  // Utilizador vindo de outra aba (?u=) que ainda não tem conversa
  useEffect(() => {
    if (!activo || !conversas || conversas.some((c) => c.user_id === activo) || extra?.user_id === activo) return
    api(`/users/${activo}`).then((r) => setExtra({ user_id: activo, nome: r.utilizador.nome, email: r.utilizador.email, total: 0, nao_lidas: 0 })).catch(() => {})
  }, [activo, conversas, extra])

  const lista = useMemo(() => {
    const todas = [...(conversas || [])]
    if (extra && !todas.some((c) => c.user_id === extra.user_id)) todas.unshift(extra)
    const q = busca.toLowerCase()
    return todas.filter((c) => `${c.nome} ${c.email}`.toLowerCase().includes(q))
      .sort((a, b) => (b.nao_lidas - a.nao_lidas) || (new Date(b.ultima?.criado_em || 0) - new Date(a.ultima?.criado_em || 0)))
  }, [conversas, extra, busca])

  const actual = lista.find((c) => c.user_id === activo)
  const totalNaoLidas = (conversas || []).reduce((s, c) => s + (c.nao_lidas || 0), 0)

  function abrir(id) {
    setActivo(id)
    setMensagens([])
    const p = new URLSearchParams(params)
    p.set('u', id)
    p.delete('ref')
    setParams(p, { replace: true })
  }

  async function enviar(e) {
    e?.preventDefault()
    if (!texto.trim() || !activo || enviando) return
    setEnviando(true)
    try {
      const r = await api(`/mensagens/${activo}`, { method: 'POST', body: JSON.stringify({ conteudo: texto.trim(), referencia: ref || null }) })
      setMensagens((m) => [...m, r.mensagem])
      setTexto('')
      setRef('')
      carregarConversas()
    } catch (err) {
      toast(err.message, 'erro')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="panel-rise space-y-5">
      <CabecalhoPagina numero="04" etiqueta="suporte" titulo="Mensagens" descricao="Conversa directa com cada utilizador, em tempo real. As respostas automáticas aparecem com a etiqueta IA.">
        <Botao variante="primario" Icone={Plus} onClick={() => setNova(true)}>Nova conversa</Botao>
      </CabecalhoPagina>
      <AvisoMigracao activo={migracao} />
      <AtendimentoIA />

      <div className="grid h-[calc(100dvh-19rem)] min-h-[520px] border border-line bg-surface lg:grid-cols-[340px_1fr]">
        <aside className={`${activo ? 'hidden lg:flex' : 'flex'} min-h-0 flex-col border-r border-line`}>
          <div className="space-y-2 border-b border-line p-3">
            <div className="flex items-center justify-between">
              <p className="admin-label text-ink/50">Conversas{totalNaoLidas > 0 && <span className="ml-2 bg-brand px-1.5 py-0.5 font-bold text-night">{totalNaoLidas} por ler</span>}</p>
              <IndicadorAoVivo />
            </div>
            <div className="relative">
              <Search size={14} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink/35" />
              <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Procurar conversa…" className={`${INPUT} pl-8`} />
            </div>
          </div>
          <ul className="flex-1 divide-y divide-line overflow-y-auto">
            {conversas === null && [0, 1, 2].map((i) => <li key={i} className="m-3 h-12 animate-pulse bg-paper" />)}
            {conversas && lista.length === 0 && (
              <li className="px-5 py-12 text-center">
                <MessagesSquare className="mx-auto text-ink/25" size={26} />
                <p className="mt-3 text-sm font-semibold">Sem conversas</p>
                <p className="mt-1 text-xs text-ink/50">Quando um utilizador escrever no perfil, aparece aqui na hora.</p>
              </li>
            )}
            {lista.map((c) => {
              const ultimaIA = c.ultima && ehIA(c.ultima)
              return (
                <li key={c.user_id}>
                  <button type="button" onClick={() => abrir(c.user_id)} className={`relative flex w-full items-start gap-3 px-4 py-3 text-left transition-colors ${activo === c.user_id ? 'bg-paper' : 'hover:bg-paper/60'}`}>
                    {activo === c.user_id && <span className="absolute inset-y-0 left-0 w-0.5 bg-brand" />}
                    <span className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center font-mono text-[11px] font-bold ${c.nao_lidas ? 'bg-brand text-night' : 'bg-night text-white'}`}>
                      {iniciais(c.nome)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className={`truncate text-sm ${c.nao_lidas ? 'font-bold' : 'font-medium'}`}>{c.nome}</span>
                        <span className="shrink-0 font-mono text-[10px] text-ink/40">{c.ultima ? tempoRelativo(c.ultima.criado_em) : 'nova'}</span>
                      </span>
                      <span className="mt-0.5 flex items-center gap-2">
                        <span className="truncate text-xs text-ink/55">
                          {c.ultima ? `${ultimaIA ? 'IA: ' : c.ultima.autor_tipo === 'admin' ? 'Tu: ' : ''}${c.ultima.conteudo}` : c.email}
                        </span>
                        {c.nao_lidas > 0 && <span className="shrink-0 bg-brand px-1.5 font-mono text-[10px] font-bold text-night">{c.nao_lidas}</span>}
                      </span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </aside>

        <section className={`${activo ? 'flex' : 'hidden lg:flex'} min-h-0 flex-col`}>
          {!activo ? (
            <div className="flex flex-1 items-center justify-center p-6"><EstadoVazio Icone={MessagesSquare} titulo="Escolhe uma conversa" texto="Ou inicia uma nova para falar com qualquer utilizador registado." accao="Nova conversa" onAccao={() => setNova(true)} /></div>
          ) : (
            <>
              <header className="flex items-center gap-3 border-b border-line px-4 py-3">
                <button type="button" onClick={() => setActivo(null)} className="flex h-9 w-9 items-center justify-center border border-line lg:hidden" aria-label="Voltar"><ArrowLeft size={16} /></button>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center bg-night font-mono text-[11px] font-bold text-white">{iniciais(actual?.nome)}</span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{actual?.nome || '…'}</p>
                  <p className="truncate text-xs text-ink/50">{actual?.email}</p>
                </div>
                <div className="ml-auto"><IndicadorAoVivo /></div>
              </header>
              <div className="flex-1 space-y-3 overflow-y-auto bg-paper/50 p-4 sm:p-5">
                {mensagens.length === 0 && <p className="py-10 text-center text-sm text-ink/45">Ainda sem mensagens. Escreve a primeira abaixo.</p>}
                {mensagens.map((m, i) => {
                  const admin = m.autor_tipo === 'admin'
                  const ia = ehIA(m)
                  const novoDia = i === 0 || new Date(m.criado_em).toDateString() !== new Date(mensagens[i - 1].criado_em).toDateString()
                  return (
                    <div key={m.id}>
                      {novoDia && <p className="my-3 text-center font-mono text-[10px] tracking-[0.1em] text-ink/40 uppercase">{formatarData(m.criado_em)}</p>}
                      <div className={`flex ${admin ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[80%] px-4 py-2.5 ${ia ? 'border border-ok/40 bg-ok/[0.08]' : admin ? 'bg-ink text-paper' : 'border border-line bg-surface'}`}>
                          <p className={`flex items-center gap-1.5 font-mono text-[10px] tracking-[0.08em] uppercase ${ia ? 'text-ok' : admin ? 'text-paper/55' : 'text-ink/45'}`}>
                            {ia ? <Bot size={11} /> : admin ? null : <UserRound size={11} />}
                            {ia ? 'Resposta automática · IA' : m.autor_nome || (admin ? 'Equipa' : 'Utilizador')}{m.referencia ? ` · ${m.referencia}` : ''}
                          </p>
                          <div className="mt-1 text-sm leading-relaxed">{admin && !ia ? <p className="whitespace-pre-wrap">{m.conteudo}</p> : <Markdown texto={m.conteudo} />}</div>
                          <p className={`mt-1 flex items-center gap-1 text-[10px] ${admin && !ia ? 'text-paper/45' : 'text-ink/40'}`}>
                            {new Date(m.criado_em).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })}
                            {admin && m.lida_utilizador && <><CheckCheck size={12} /> lida</>}
                          </p>
                        </div>
                      </div>
                    </div>
                  )
                })}
                <div ref={fim} />
              </div>
              <form onSubmit={enviar} className="space-y-2 border-t border-line p-3">
                {ref && <p className="text-xs text-ink/55">Sobre a candidatura <span className="font-mono">{ref}</span> <button type="button" className="underline" onClick={() => setRef('')}>remover</button></p>}
                <div className="flex items-end gap-2">
                  <textarea rows={2} value={texto} onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) enviar(e) }} placeholder="Escreve a resposta… (Enter envia, Shift+Enter muda de linha)" className={`${INPUT} flex-1 resize-none py-2.5`} />
                  <Botao variante="primario" Icone={Send} aCarregar={enviando} disabled={!texto.trim()} type="submit" onClick={enviar}>Enviar</Botao>
                </div>
              </form>
            </>
          )}
        </section>
      </div>

      {nova && <NovaConversa onFechar={() => setNova(false)} onEscolher={(u) => { setNova(false); setExtra({ user_id: u.id, nome: u.nome, email: u.email, total: 0, nao_lidas: 0 }); abrir(u.id) }} />}
    </div>
  )
}
