import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  CheckCircle2, ChevronRight, Columns3, Filter, History, List, MessageSquare, RefreshCw, Search, Sparkles, Trash2, X, XCircle,
} from 'lucide-react'
import { api } from '../api.js'
import { useTempoReal } from '../lib/tempoReal.js'
import {
  BotoesExportar, Botao, CabecalhoPagina, Campo, Carregando, Erro, EstadoVazio, INPUT, Modal, SeloTecnocrata,
  formatarData, useToast,
} from '../components/ui.jsx'

const ESTADOS = {
  submetida: { label: 'Nova', style: 'bg-brand/30 text-ink', Icon: Sparkles },
  em_verificacao: { label: 'Em análise', style: 'bg-blue-500/15 text-blue-700 dark:text-blue-300', Icon: Search },
  aprovada: { label: 'Aprovada', style: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300', Icon: CheckCircle2 },
  rejeitada: { label: 'Não seleccionada', style: 'bg-red-500/15 text-red-700 dark:text-red-300', Icon: XCircle },
}
const MOVIMENTOS = { submetida: ['em_verificacao'], em_verificacao: ['aprovada', 'rejeitada'], aprovada: ['em_verificacao'], rejeitada: ['em_verificacao'] }
const EVENTOS = { criada: 'Candidatura criada', estado: 'Estado alterado', nota: 'Nota actualizada', edicao: 'Dados editados' }
const FILTROS_VAZIOS = { q: '', estado: 'todas', selo: 'todas', area: 'todas', municipio: 'todos', de: '', ate: '', utilizador: '', ordem: 'recentes' }

function Estado({ value }) {
  const item = ESTADOS[value] || ESTADOS.submetida
  return <span className={`inline-flex shrink-0 items-center gap-1 px-2 py-1 font-mono text-[10px] font-medium tracking-[0.06em] uppercase ${item.style}`}><item.Icon aria-hidden="true" size={11} strokeWidth={2} />{item.label}</span>
}

function Info({ rotulo, valor }) {
  return <div className="border border-line bg-paper p-3"><p className="admin-label text-ink/45">{rotulo}</p><p className="mt-1.5 text-sm font-medium break-words text-ink/85">{valor || '—'}</p></div>
}

function diasDesde(d) { return Math.floor((Date.now() - new Date(d).getTime()) / 86_400_000) }
function idadeStyle(dias) { return dias >= 7 ? 'border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300' : dias >= 3 ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300' : 'border-line bg-paper text-ink/55' }

function Detalhe({ candidatura, onClose, onUpdated, onDeleted }) {
  const toast = useToast()
  const navigate = useNavigate()
  const [aba, setAba] = useState('avaliar')
  const [media, setMedia] = useState(null)
  const [historico, setHistorico] = useState(null)
  const [status, setStatus] = useState(candidatura.status)
  const [nota, setNota] = useState(candidatura.admin_nota || '')
  const [busy, setBusy] = useState('')
  const c = candidatura

  useEffect(() => {
    let activo = true
    api(`/candidaturas/${c.referencia}/media`).then((m) => activo && setMedia(m)).catch(() => activo && setMedia({}))
    api(`/candidaturas/${c.referencia}/historico`).then((h) => activo && setHistorico(h.historico)).catch(() => activo && setHistorico([]))
    return () => { activo = false }
  }, [c.referencia])

  async function guardar() {
    setBusy('guardar')
    try {
      const r = await api(`/candidaturas/${c.referencia}`, { method: 'PATCH', body: JSON.stringify({ status, nota }) })
      onUpdated(r.candidatura)
      toast(c.user_id ? 'Decisão guardada. O utilizador foi notificado.' : 'Decisão guardada.')
      api(`/candidaturas/${c.referencia}/historico`).then((h) => setHistorico(h.historico)).catch(() => {})
      window.dispatchEvent(new Event('tecnato:contadores'))
    } catch (e) {
      toast(e.message, 'erro')
    } finally {
      setBusy('')
    }
  }

  async function apagar() {
    if (!window.confirm(`Apagar definitivamente ${c.referencia} (${c.projecto})? O vídeo e a foto também são apagados.`)) return
    setBusy('apagar')
    try {
      await api(`/candidaturas/${c.referencia}`, { method: 'DELETE' })
      toast('Candidatura apagada.')
      onDeleted(c.referencia)
    } catch (e) {
      toast(e.message, 'erro')
      setBusy('')
    }
  }

  return (
    <Modal aberto onFechar={onClose} etiqueta={`${c.referencia} · versão ${c.versao || 1}`} titulo={c.projecto}>
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-5 py-3 sm:px-7">
        <Estado value={c.status} />
        {c.selo_tecnocrata && <SeloTecnocrata />}
        <span className="text-xs text-ink/55">{c.equipa} · {c.municipio} · recebida {formatarData(c.created_at)}</span>
      </div>
      <div className="flex border-b border-line px-5 sm:px-7" role="tablist">
        {[['avaliar', 'Avaliar'], ['dados', 'Dados'], ['historico', `Histórico${historico ? ` (${historico.length})` : ''}`]].map(([id, l]) => (
          <button key={id} type="button" role="tab" aria-selected={aba === id} onClick={() => setAba(id)} className={`relative min-h-11 px-3 text-sm font-medium ${aba === id ? 'text-ink' : 'text-ink/50 hover:text-ink'}`}>
            {l}{aba === id && <span className="absolute inset-x-2 bottom-0 h-0.5 bg-brand text-night" />}
          </button>
        ))}
      </div>

      <div className="p-5 sm:p-7">
        {aba === 'avaliar' && (
          <div className="space-y-5">
            <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
              {media?.videoUrl ? <video src={media.videoUrl} controls className="aspect-video w-full bg-night" /> : <div className="flex aspect-video items-center justify-center bg-night font-mono text-[11px] tracking-[0.1em] text-white/50">{media ? 'SEM VÍDEO DISPONÍVEL' : 'A CARREGAR VÍDEO…'}</div>}
              {media?.fotoUrl ? <img src={media.fotoUrl} alt={`Equipa ${c.equipa}`} className="aspect-video w-full bg-paper object-contain" /> : <div className="flex aspect-video items-center justify-center border border-dashed border-line text-xs text-ink/40">{media ? 'Sem foto' : '…'}</div>}
            </div>
            <div className="border border-line bg-paper p-4"><p className="admin-label text-ink/45">Descrição</p><p className="mt-2 text-sm leading-relaxed text-ink/80">{c.descricao}</p></div>
            <section className="border-t-2 border-brand bg-paper p-5">
              <div className="grid gap-4 sm:grid-cols-3">
                <Campo rotulo="Estado">
                  <select value={status} onChange={(e) => setStatus(e.target.value)} className={INPUT}>{Object.entries(ESTADOS).map(([v, i]) => <option key={v} value={v}>{i.label}</option>)}</select>
                </Campo>
                <Campo rotulo="Nota para a equipa candidata" className="sm:col-span-2">
                  <textarea rows={4} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Escreve uma nota clara — aparece no perfil do candidato." className={`${INPUT} py-2.5`} />
                </Campo>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Botao variante="primario" aCarregar={busy === 'guardar'} onClick={guardar}>Guardar decisão</Botao>
                {c.user_id && <Botao Icone={MessageSquare} onClick={() => navigate(`/mensagens?u=${c.user_id}&ref=${c.referencia}`)}>Mensagem</Botao>}
                <Botao variante="fantasma" Icone={Trash2} aCarregar={busy === 'apagar'} onClick={apagar} className="ml-auto text-erro!">Apagar</Botao>
              </div>
              {c.avaliado_em && <p className="mt-3 text-xs text-ink/45">Última avaliação: {formatarData(c.avaliado_em, true)}{c.avaliado_por ? ` · ${c.avaliado_por}` : ''}</p>}
            </section>
          </div>
        )}

        {aba === 'dados' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Info rotulo="Equipa" valor={c.equipa} /><Info rotulo="Projecto" valor={c.projecto} />
            <Info rotulo="Tipo / área" valor={c.area} /><Info rotulo="Município" valor={c.municipio} />
            <Info rotulo="WhatsApp" valor={c.whatsapp} /><Info rotulo="Email" valor={c.email} />
            <Info rotulo="Conta ligada" valor={c.user_email || 'Sem conta'} /><Info rotulo="Origem" valor={c.origem === 'tecnocrata' ? 'Tecnocrata (selo)' : 'Formulário'} />
          </div>
        )}

        {aba === 'historico' && (
          historico === null ? <Carregando linhas={3} /> : historico.length === 0 ? (
            <EstadoVazio Icone={History} compacto titulo="Sem histórico registado" texto="As próximas alterações de estado e notas ficam registadas aqui, com versão e autor." />
          ) : (
            <ol className="space-y-0">
              {historico.map((h) => (
                <li key={h.id} className="relative border-l border-line pb-5 pl-6 last:pb-0">
                  <span className={`absolute top-1 -left-[6px] h-3 w-3 ${h.status === 'aprovada' ? 'bg-ok' : h.status === 'rejeitada' ? 'bg-erro' : 'bg-brand text-night'}`} />
                  <p className="text-sm font-semibold">{EVENTOS[h.evento] || h.evento}{h.status ? ` → ${ESTADOS[h.status]?.label || h.status}` : ''}</p>
                  <p className="mt-0.5 font-mono text-[11px] text-ink/50">v{h.versao} · {formatarData(h.criado_em, true)} · {h.autor_tipo}{h.autor ? ` (${h.autor})` : ''}</p>
                  {h.detalhes?.nota && <p className="mt-1.5 border-l-2 border-line pl-3 text-xs text-ink/70">{h.detalhes.nota}</p>}
                </li>
              ))}
            </ol>
          )
        )}
      </div>
    </Modal>
  )
}

function Pipeline({ linhas, onAbrir, onMover, busy }) {
  return (
    <div className="grid gap-3 lg:grid-cols-4">
      {Object.entries(ESTADOS).map(([key, item]) => {
        const cards = linhas.filter((r) => r.status === key)
        return (
          <section key={key} className="flex flex-col border border-line bg-paper">
            <header className={`flex items-center justify-between gap-2 border-b border-line px-3 py-2.5 ${key === 'submetida' ? 'bg-brand/25' : 'bg-surface'}`}>
              <p className="admin-label flex items-center gap-1.5 text-ink/60"><item.Icon size={13} strokeWidth={1.8} />{item.label}</p>
              <span className="font-mono text-xs font-bold">{cards.length}</span>
            </header>
            <div className="max-h-[65vh] flex-1 space-y-2 overflow-y-auto p-2">
              {cards.length === 0 && <p className="px-2 py-8 text-center text-[11px] text-ink/40">Coluna vazia</p>}
              {cards.map((row) => {
                const dias = diasDesde(row.created_at)
                return (
                  <article key={row.referencia} className="border border-line bg-surface p-3 transition-colors hover:border-ink/40">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] text-ink/45">{row.referencia}</span>
                      <span className="flex items-center gap-1">{row.selo_tecnocrata && <SeloTecnocrata compacto />}<span className={`border px-1.5 py-0.5 font-mono text-[10px] ${idadeStyle(dias)}`}>{dias}d</span></span>
                    </div>
                    <button type="button" onClick={() => onAbrir(row)} className="mt-1.5 block w-full text-left">
                      <p className="truncate text-xs font-semibold">{row.projecto}</p>
                      <p className="mt-0.5 truncate text-[11px] text-ink/55">{row.equipa} · {row.municipio}</p>
                    </button>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {MOVIMENTOS[key].map((d) => (
                        <button key={d} type="button" disabled={busy} onClick={() => onMover(row, d)} className="border border-line px-2 py-1 font-mono text-[10px] tracking-[0.05em] text-ink/65 uppercase hover:border-ink hover:text-ink disabled:opacity-50">→ {ESTADOS[d].label}</button>
                      ))}
                    </div>
                  </article>
                )
              })}
            </div>
          </section>
        )
      })}
    </div>
  )
}

export default function Candidaturas() {
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const [linhas, setLinhas] = useState([])
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState('')
  const [f, setF] = useState(FILTROS_VAZIOS)
  const [filtrosAbertos, setFiltrosAbertos] = useState(false)
  const [seleccao, setSeleccao] = useState([])
  const [lote, setLote] = useState({ status: 'aprovada', nota: '' })
  const [busy, setBusy] = useState(false)
  const [detalhe, setDetalhe] = useState(null)
  const [vista, setVista] = useState(() => localStorage.getItem('tec:vista-cand') || 'lista')

  const carregar = useCallback(() => {
    setLoading(true)
    api('/candidaturas')
      .then((j) => { setLinhas(j.candidaturas); setErro('') })
      .catch((e) => setErro(e.message))
      .finally(() => setLoading(false))
  }, [])
  useEffect(() => { carregar() }, [carregar])
  // Nova candidatura ou alteração feita noutra sessão: actualiza sem piscar
  useTempoReal(() => {
    api('/candidaturas').then((j) => setLinhas(j.candidaturas)).catch(() => {})
  }, ['candidatura', 'tecnocrata'])
  useEffect(() => { localStorage.setItem('tec:vista-cand', vista) }, [vista])

  // Abrir directamente por link (?ref=TEC-XXXX, vindo de notificações)
  useEffect(() => {
    const ref = params.get('ref')
    if (ref && linhas.length) {
      const alvo = linhas.find((l) => l.referencia === ref)
      if (alvo) setDetalhe(alvo)
      params.delete('ref')
      setParams(params, { replace: true })
    }
  }, [linhas, params, setParams])

  const set = (k, v) => setF((x) => ({ ...x, [k]: v }))
  const municipios = useMemo(() => [...new Set(linhas.map((r) => r.municipio).filter(Boolean))].sort(), [linhas])
  const areas = useMemo(() => [...new Set(linhas.map((r) => r.area).filter(Boolean))].sort(), [linhas])

  const filtradas = useMemo(() => {
    const q = f.q.trim().toLowerCase()
    const u = f.utilizador.trim().toLowerCase()
    const de = f.de ? new Date(`${f.de}T00:00:00`).getTime() : null
    const ate = f.ate ? new Date(`${f.ate}T23:59:59`).getTime() : null
    return linhas.filter((r) => {
      const t = new Date(r.created_at).getTime()
      return (!q || [r.projecto, r.equipa, r.referencia, r.descricao].join(' ').toLowerCase().includes(q))
        && (f.estado === 'todas' || r.status === f.estado)
        && (f.selo === 'todas' || (f.selo === 'com' ? r.selo_tecnocrata : !r.selo_tecnocrata))
        && (f.area === 'todas' || r.area === f.area)
        && (f.municipio === 'todos' || r.municipio === f.municipio)
        && (!u || [r.user_email, r.user_nome, r.email, r.whatsapp].join(' ').toLowerCase().includes(u))
        && (!de || t >= de) && (!ate || t <= ate)
    }).sort((a, b) => f.ordem === 'recentes' ? new Date(b.created_at) - new Date(a.created_at) : f.ordem === 'antigas' ? new Date(a.created_at) - new Date(b.created_at) : a.projecto.localeCompare(b.projecto, 'pt'))
  }, [linhas, f])

  const contagem = Object.fromEntries(Object.keys(ESTADOS).map((k) => [k, linhas.filter((r) => r.status === k).length]))
  const comSelo = linhas.filter((r) => r.selo_tecnocrata).length
  const filtrosActivos = Object.entries(f).filter(([k, v]) => k !== 'ordem' && k !== 'q' && v !== FILTROS_VAZIOS[k]).length

  function actualizar(nova) {
    setLinhas((l) => l.map((r) => (r.referencia === nova.referencia ? { ...r, ...nova } : r)))
    setDetalhe((d) => (d?.referencia === nova.referencia ? { ...d, ...nova } : d))
  }

  async function aplicarLote() {
    if (!seleccao.length) return
    const acao = lote.status === 'aprovada' ? 'Aprovar' : lote.status === 'rejeitada' ? 'Não seleccionar' : 'Mover'
    if (!window.confirm(`${acao} ${seleccao.length} candidatura(s)? Os candidatos com conta são notificados.`)) return
    setBusy(true)
    try {
      const r = await api('/candidaturas/lote', { method: 'POST', body: JSON.stringify({ referencias: seleccao, status: lote.status, nota: lote.nota }) })
      r.candidaturas.forEach(actualizar)
      setSeleccao([])
      setLote((x) => ({ ...x, nota: '' }))
      toast(`${r.candidaturas.length} candidatura(s) actualizadas${r.falhas.length ? ` · ${r.falhas.length} falharam` : ''}.`, r.falhas.length ? 'erro' : 'ok')
      window.dispatchEvent(new Event('tecnato:contadores'))
    } catch (e) {
      toast(e.message, 'erro')
    } finally {
      setBusy(false)
    }
  }

  async function mover(row, novo) {
    setBusy(true)
    try {
      const r = await api(`/candidaturas/${row.referencia}`, { method: 'PATCH', body: JSON.stringify({ status: novo, nota: row.admin_nota || '' }) })
      actualizar(r.candidatura)
      toast(`${row.referencia} → ${ESTADOS[novo].label}`)
    } catch (e) {
      toast(e.message, 'erro')
    } finally {
      setBusy(false)
    }
  }

  const colunasExport = [
    { chave: 'referencia', titulo: 'Referência', largura: 24 },
    { chave: 'projecto', titulo: 'Projecto' },
    { chave: 'equipa', titulo: 'Equipa' },
    { chave: 'area', titulo: 'Tipo / área' },
    { chave: 'municipio', titulo: 'Município' },
    { chave: 'status', titulo: 'Estado', formato: (v) => ESTADOS[v]?.label || v },
    { chave: 'selo_tecnocrata', titulo: 'Selo', formato: (v) => (v ? 'Sim' : 'Não'), largura: 14 },
    { chave: (r) => r.user_email || r.email, titulo: 'Contacto' },
    { chave: 'created_at', titulo: 'Recebida', formato: (v) => formatarData(v) },
  ]

  return (
    <div className="panel-rise space-y-5">
      <CabecalhoPagina numero="02" etiqueta="triagem" titulo="Candidaturas" descricao="Analisa, decide e acompanha os projectos — com histórico de versões e selo Tecnocrata.">
        <div className="flex border border-line bg-surface">
          <button type="button" onClick={() => setVista('lista')} aria-pressed={vista === 'lista'} className={`flex min-h-10 items-center gap-1.5 px-3 font-mono text-[10px] tracking-[0.1em] uppercase ${vista === 'lista' ? 'bg-ink text-paper' : 'hover:bg-paper'}`}><List size={13} />Lista</button>
          <button type="button" onClick={() => setVista('pipeline')} aria-pressed={vista === 'pipeline'} className={`flex min-h-10 items-center gap-1.5 px-3 font-mono text-[10px] tracking-[0.1em] uppercase ${vista === 'pipeline' ? 'bg-ink text-paper' : 'hover:bg-paper'}`}><Columns3 size={13} />Pipeline</button>
        </div>
        <Botao Icone={RefreshCw} aCarregar={loading && linhas.length > 0} onClick={carregar}>Actualizar</Botao>
        <BotoesExportar nome="candidaturas" titulo="Candidaturas" subtitulo={`${filtradas.length} de ${linhas.length} · filtros aplicados`} colunas={colunasExport} linhas={filtradas}
          resumo={[['Total', filtradas.length], ['Com selo', filtradas.filter((r) => r.selo_tecnocrata).length], ['Aprovadas', filtradas.filter((r) => r.status === 'aprovada').length], ['Pendentes', filtradas.filter((r) => r.status === 'submetida' || r.status === 'em_verificacao').length]]} />
      </CabecalhoPagina>

      <div className="grid grid-cols-2 border border-line bg-surface sm:grid-cols-5">
        {Object.entries(ESTADOS).map(([k, i]) => (
          <button key={k} type="button" onClick={() => set('estado', f.estado === k ? 'todas' : k)} aria-pressed={f.estado === k} className={`border-r border-b border-line p-4 text-left transition-colors sm:border-b-0 ${f.estado === k ? 'bg-ink text-paper' : 'hover:bg-paper'}`}>
            <p className={`admin-label ${f.estado === k ? 'text-paper/60' : 'text-ink/50'}`}>{i.label}</p>
            <p className="mt-1 text-2xl font-bold tracking-[-0.04em]">{contagem[k]}</p>
          </button>
        ))}
        <button type="button" onClick={() => set('selo', f.selo === 'com' ? 'todas' : 'com')} aria-pressed={f.selo === 'com'} className={`col-span-2 p-4 text-left transition-colors sm:col-span-1 ${f.selo === 'com' ? 'bg-brand text-night' : 'hover:bg-paper'}`}>
          <p className={`admin-label ${f.selo === 'com' ? 'text-night/60' : 'text-ink/50'}`}>Selo Tecnocrata</p>
          <p className="mt-1 text-2xl font-bold tracking-[-0.04em]">{comSelo}</p>
        </button>
      </div>

      <div className="border border-line bg-surface">
        <div className="flex flex-wrap items-center gap-2 p-3">
          <div className="relative min-w-[220px] flex-1">
            <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink/35" />
            <input value={f.q} onChange={(e) => set('q', e.target.value)} placeholder="Procurar projecto, equipa, referência ou descrição…" className={`${INPUT} pl-9`} />
          </div>
          <Botao Icone={Filter} variante={filtrosAbertos || filtrosActivos ? 'primario' : 'secundario'} onClick={() => setFiltrosAbertos((v) => !v)} aria-expanded={filtrosAbertos}>
            Filtros{filtrosActivos ? ` · ${filtrosActivos}` : ''}
          </Botao>
          <select value={f.ordem} onChange={(e) => set('ordem', e.target.value)} className={`${INPUT.replace('w-full', 'w-auto')}`} aria-label="Ordenar">
            <option value="recentes">Mais recentes</option><option value="antigas">Mais antigas</option><option value="projecto">Nome do projecto</option>
          </select>
        </div>
        {filtrosAbertos && (
          <div className="grid gap-3 border-t border-line bg-paper p-3 sm:grid-cols-2 lg:grid-cols-6">
            <Campo rotulo="Selo"><select value={f.selo} onChange={(e) => set('selo', e.target.value)} className={INPUT}><option value="todas">Todas</option><option value="com">Com selo Tecnocrata</option><option value="sem">Sem selo</option></select></Campo>
            <Campo rotulo="Tipo / área"><select value={f.area} onChange={(e) => set('area', e.target.value)} className={INPUT}><option value="todas">Todas</option>{areas.map((a) => <option key={a}>{a}</option>)}</select></Campo>
            <Campo rotulo="Município"><select value={f.municipio} onChange={(e) => set('municipio', e.target.value)} className={INPUT}><option value="todos">Todos</option>{municipios.map((m) => <option key={m}>{m}</option>)}</select></Campo>
            <Campo rotulo="Desde"><input type="date" value={f.de} onChange={(e) => set('de', e.target.value)} className={INPUT} /></Campo>
            <Campo rotulo="Até"><input type="date" value={f.ate} onChange={(e) => set('ate', e.target.value)} className={INPUT} /></Campo>
            <Campo rotulo="Utilizador"><input value={f.utilizador} onChange={(e) => set('utilizador', e.target.value)} placeholder="email, nome ou telefone" className={INPUT} /></Campo>
            {filtrosActivos > 0 && <div className="sm:col-span-2 lg:col-span-6"><Botao tamanho="sm" variante="fantasma" Icone={X} onClick={() => setF((x) => ({ ...FILTROS_VAZIOS, q: x.q, ordem: x.ordem }))}>Limpar filtros</Botao></div>}
          </div>
        )}
      </div>

      {seleccao.length > 0 && (
        <div className="sticky top-[72px] z-20 flex flex-wrap items-center gap-2 border border-brand bg-brand px-4 py-3 text-night shadow-lg">
          <p className="text-sm font-semibold">{seleccao.length} seleccionada{seleccao.length > 1 ? 's' : ''}</p>
          <select value={lote.status} onChange={(e) => setLote((x) => ({ ...x, status: e.target.value }))} className="min-h-9 border border-night/20 bg-surface px-2 text-xs text-night" aria-label="Acção em massa">
            <option value="aprovada">Aprovar</option><option value="rejeitada">Não seleccionar</option><option value="em_verificacao">Mover para análise</option><option value="submetida">Voltar a "nova"</option>
          </select>
          <input value={lote.nota} onChange={(e) => setLote((x) => ({ ...x, nota: e.target.value }))} placeholder="Nota opcional para todos" className="min-h-9 min-w-[180px] flex-1 border border-night/20 bg-surface px-2 text-xs text-night" />
          <button type="button" onClick={aplicarLote} disabled={busy} className="min-h-9 bg-night px-4 font-mono text-[10px] tracking-[0.1em] text-white uppercase disabled:opacity-50">{busy ? 'A aplicar…' : 'Aplicar em massa'}</button>
          <button type="button" onClick={() => setSeleccao([])} className="text-xs font-semibold underline">Limpar</button>
        </div>
      )}

      <Erro mensagem={erro} onTentar={carregar} />

      {loading && !linhas.length ? <Carregando linhas={6} /> : linhas.length === 0 ? (
        <EstadoVazio titulo="Ainda não há candidaturas" texto="Quando alguém submeter pelo site ou com a Tecnocrata, aparece aqui imediatamente." accao="Actualizar" onAccao={carregar} />
      ) : filtradas.length === 0 ? (
        <EstadoVazio Icone={Search} titulo="Nenhuma candidatura com estes filtros" texto="Experimenta alargar as datas ou limpar os filtros." accao="Limpar filtros" onAccao={() => setF(FILTROS_VAZIOS)} />
      ) : vista === 'pipeline' ? (
        <Pipeline linhas={filtradas} onAbrir={setDetalhe} onMover={mover} busy={busy} />
      ) : (
        <div className="overflow-hidden border border-line bg-surface">
          <div className="admin-label hidden grid-cols-[36px_minmax(220px,1.6fr)_1fr_110px_150px_28px] gap-4 border-b border-line bg-paper px-5 py-3 text-ink/45 lg:grid">
            <input aria-label="Seleccionar todas" type="checkbox" className="accent-brand" checked={filtradas.every((r) => seleccao.includes(r.referencia))} onChange={(e) => setSeleccao(e.target.checked ? filtradas.map((r) => r.referencia) : [])} />
            <span>Projecto</span><span>Tipo e município</span><span>Recebida</span><span>Estado</span><span />
          </div>
          {filtradas.map((row) => (
            <article key={row.referencia} className={`grid grid-cols-[28px_1fr_20px] items-center gap-3 border-b border-line px-4 py-3.5 transition-colors last:border-b-0 hover:bg-paper lg:grid-cols-[36px_minmax(220px,1.6fr)_1fr_110px_150px_28px] lg:gap-4 lg:px-5 ${seleccao.includes(row.referencia) ? 'bg-brand/[0.07]' : ''}`}>
              <input aria-label={`Seleccionar ${row.projecto}`} type="checkbox" className="accent-brand" checked={seleccao.includes(row.referencia)} onChange={() => setSeleccao((s) => (s.includes(row.referencia) ? s.filter((x) => x !== row.referencia) : [...s, row.referencia]))} />
              <button type="button" onClick={() => setDetalhe(row)} className="min-w-0 text-left">
                <p className="flex items-center gap-2 truncate text-sm font-semibold">{row.projecto}{row.selo_tecnocrata && <SeloTecnocrata compacto />}</p>
                <p className="mt-0.5 truncate text-xs text-ink/55">{row.equipa} · <span className="font-mono">{row.referencia}</span>{row.user_email ? ` · ${row.user_email}` : ''}</p>
                <div className="mt-1.5 flex items-center gap-2 lg:hidden"><Estado value={row.status} /><span className="truncate text-[11px] text-ink/50">{row.area}</span></div>
              </button>
              <div className="hidden min-w-0 lg:block"><p className="truncate text-sm">{row.area}</p><p className="mt-0.5 text-xs text-ink/55">{row.municipio}</p></div>
              <p className="hidden text-xs text-ink/60 lg:block">{formatarData(row.created_at)}<span className={`ml-1.5 border px-1 font-mono text-[10px] ${idadeStyle(diasDesde(row.created_at))}`}>{diasDesde(row.created_at)}d</span></p>
              <div className="hidden lg:block"><Estado value={row.status} /></div>
              <button type="button" onClick={() => setDetalhe(row)} aria-label={`Abrir ${row.projecto}`} className="text-ink/40 hover:text-ink"><ChevronRight size={18} /></button>
            </article>
          ))}
        </div>
      )}

      {detalhe && (
        <Detalhe
          key={detalhe.referencia}
          candidatura={detalhe}
          onClose={() => setDetalhe(null)}
          onUpdated={actualizar}
          onDeleted={(ref) => { setLinhas((l) => l.filter((r) => r.referencia !== ref)); setDetalhe(null) }}
        />
      )}
    </div>
  )
}
