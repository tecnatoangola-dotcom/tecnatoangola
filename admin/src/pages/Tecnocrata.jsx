import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bot, ChevronRight, MessageSquare, RefreshCw, Search } from 'lucide-react'
import { api } from '../api.js'
import Markdown from '../components/Markdown.jsx'
import {
  AvisoMigracao, BotoesExportar, Botao, CabecalhoPagina, Carregando, Erro, EstadoVazio, INPUT, Kpi, Modal,
  formatarData, tempoRelativo,
} from '../components/ui.jsx'

const ESTADOS = {
  em_curso: { label: 'Em curso', style: 'bg-brand/30 text-ink' },
  submetido: { label: 'Submetido', style: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' },
  abandonado: { label: 'Abandonado', style: 'bg-ink/10 text-ink/60' },
}
const CAMPOS = { equipa: 'Equipa', projecto: 'Projecto', area: 'Área', municipio: 'Município', descricao: 'Descrição', whatsapp: 'WhatsApp', email: 'Email' }

function Progresso({ valor }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-20 bg-line"><div className={`h-full ${valor >= 100 ? 'bg-ok' : 'bg-brand text-night'}`} style={{ width: `${Math.max(3, valor)}%` }} /></div>
      <span className="font-mono text-[11px] text-ink/60">{valor}%</span>
    </div>
  )
}

function Detalhe({ r, onClose }) {
  const navigate = useNavigate()
  const [conversa, setConversa] = useState(null)
  useEffect(() => { api(`/tecnocrata/rascunhos/${r.id}/conversa`).then((x) => setConversa(x.mensagens)).catch(() => setConversa([])) }, [r.id])
  const dados = r.dados || {}
  return (
    <Modal aberto onFechar={onClose} etiqueta={`rascunho · ${r.referencia}`} titulo={dados.projecto || 'Projecto sem nome'} largura="max-w-4xl">
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3 sm:px-7">
        <span className={`px-2 py-1 font-mono text-[10px] uppercase ${ESTADOS[r.estado]?.style}`}>{ESTADOS[r.estado]?.label || r.estado}</span>
        <Progresso valor={r.progresso} />
        <span className="text-xs text-ink/55">{r.user_nome || r.user_email} · actualizado {tempoRelativo(r.actualizado_em)}</span>
        <Botao tamanho="sm" Icone={MessageSquare} className="ml-auto" onClick={() => navigate(`/mensagens?u=${r.user_id}`)}>Mensagem</Botao>
      </div>
      <div className="grid gap-0 lg:grid-cols-[1fr_1.2fr]">
        <div className="border-b border-line p-5 sm:p-7 lg:border-r lg:border-b-0">
          <p className="admin-label text-ink/45">Dados recolhidos (palavras do utilizador)</p>
          <dl className="mt-3 space-y-3">
            {Object.entries(CAMPOS).map(([k, l]) => (
              <div key={k} className="border-b border-line pb-2.5">
                <dt className="flex items-center gap-2 font-mono text-[10px] tracking-[0.1em] text-ink/45 uppercase"><span className={`h-1.5 w-1.5 ${dados[k] ? 'bg-ok' : 'bg-line'}`} />{l}</dt>
                <dd className={`mt-1 text-sm ${dados[k] ? '' : 'text-ink/35'}`}>{dados[k] || 'em falta'}</dd>
              </div>
            ))}
          </dl>
          {dados._meta?.descricao_proposta && !dados.descricao && (
            <div className="mt-4 border-l-2 border-brand bg-brand/10 p-3 text-xs"><p className="font-semibold">Descrição proposta (à espera de confirmação)</p><p className="mt-1 text-ink/70">{dados._meta.descricao_proposta}</p></div>
          )}
          <p className="mt-4 font-mono text-[11px] text-ink/45">Tentativas de vídeo falhadas: {r.tentativas_video || 0}{r.tentativas_video >= 3 ? ' · sugerido WhatsApp' : ''}</p>
        </div>
        <div className="p-5 sm:p-7">
          <p className="admin-label text-ink/45">Conversa com a Tecnocrata</p>
          <div className="mt-3 max-h-[60vh] space-y-3 overflow-y-auto pr-1">
            {conversa === null && <Carregando linhas={3} />}
            {conversa?.length === 0 && <p className="text-sm text-ink/50">Sem mensagens.</p>}
            {conversa?.map((m, i) => (
              <div key={i} className={`px-3.5 py-2.5 text-sm ${m.papel === 'user' ? 'ml-8 bg-ink text-paper' : m.papel === 'assistant' ? 'mr-8 border border-line bg-paper' : 'border border-erro/40 text-xs text-erro'}`}>
                <p className={`mb-1 font-mono text-[10px] uppercase ${m.papel === 'user' ? 'text-paper/55' : 'text-ink/45'}`}>{m.papel === 'user' ? 'Utilizador' : m.papel === 'assistant' ? 'Tecnocrata' : 'Erro'} · {formatarData(m.criado_em, true)}</p>
                {m.papel === 'assistant' ? <Markdown texto={m.conteudo} /> : <p className="whitespace-pre-wrap">{m.conteudo}</p>}
              </div>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  )
}

export default function Tecnocrata() {
  const [lista, setLista] = useState([])
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState('')
  const [migracao, setMigracao] = useState(false)
  const [estado, setEstado] = useState('todos')
  const [q, setQ] = useState('')
  const [aberto, setAberto] = useState(null)

  const carregar = useCallback(() => {
    setLoading(true)
    api('/tecnocrata/rascunhos').then((r) => { setLista(r.rascunhos); setMigracao(Boolean(r.migracao_pendente)); setErro('') }).catch((e) => setErro(e.message)).finally(() => setLoading(false))
  }, [])
  useEffect(() => { carregar() }, [carregar])

  const filtrados = useMemo(() => lista.filter((r) => (estado === 'todos' || r.estado === estado)
    && (!q || `${r.referencia} ${r.dados?.projecto || ''} ${r.dados?.equipa || ''} ${r.user_email || ''}`.toLowerCase().includes(q.toLowerCase()))), [lista, estado, q])

  const conta = (e) => lista.filter((r) => r.estado === e).length
  const submetidos = conta('submetido')
  const terminados = submetidos + conta('abandonado')
  const emCurso = lista.filter((r) => r.estado === 'em_curso')
  const media = emCurso.length ? Math.round(emCurso.reduce((a, r) => a + (r.progresso || 0), 0) / emCurso.length) : 0
  const colunas = [
    { chave: 'referencia', titulo: 'Referência' }, { chave: (r) => r.dados?.projecto, titulo: 'Projecto' }, { chave: (r) => r.dados?.equipa, titulo: 'Equipa' },
    { chave: (r) => r.user_email, titulo: 'Utilizador' }, { chave: 'estado', titulo: 'Estado', formato: (v) => ESTADOS[v]?.label || v },
    { chave: 'progresso', titulo: 'Progresso', formato: (v) => `${v}%` }, { chave: (r) => (r.em_falta || []).join(', '), titulo: 'Em falta' },
    { chave: 'actualizado_em', titulo: 'Actualizado', formato: (v) => formatarData(v, true) },
  ]

  return (
    <div className="panel-rise space-y-5">
      <CabecalhoPagina numero="03" etiqueta="agente" titulo="Tecnocrata" descricao="Rascunhos guardados automaticamente enquanto os utilizadores conversam com a Tecnocrata.">
        <Botao Icone={RefreshCw} aCarregar={loading && lista.length > 0} onClick={carregar}>Actualizar</Botao>
        <BotoesExportar nome="tecnocrata-rascunhos" titulo="Rascunhos da Tecnocrata" subtitulo={`${filtrados.length} rascunhos`} colunas={colunas} linhas={filtrados} resumo={[['Em curso', emCurso.length], ['Submetidos', submetidos], ['Conclusão', `${terminados ? Math.round((submetidos / terminados) * 100) : 0}%`]]} />
      </CabecalhoPagina>
      <AvisoMigracao activo={migracao} />

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4 lg:gap-3">
        <Kpi destaque rotulo="Em curso agora" valor={emCurso.length} dica={`progresso médio ${media}%`} Icone={Bot} />
        <Kpi tom="amarelo" rotulo="Submetidos com selo" valor={submetidos} />
        <Kpi rotulo="Taxa de conclusão" valor={`${terminados ? Math.round((submetidos / terminados) * 100) : 0}%`} dica="submetidos / terminados" />
        <Kpi rotulo="Abandonados" valor={conta('abandonado')} dica="recomeçados pelo utilizador" />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[240px] flex-1 sm:max-w-sm">
          <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink/35" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Referência, projecto, equipa ou email…" className={`${INPUT} pl-9`} />
        </div>
        <div className="flex border border-line bg-surface">
          {[['todos', 'Todos'], ...Object.entries(ESTADOS).map(([k, v]) => [k, v.label])].map(([k, l]) => (
            <button key={k} type="button" onClick={() => setEstado(k)} aria-pressed={estado === k} className={`min-h-10 px-3 font-mono text-[10px] tracking-[0.08em] uppercase ${estado === k ? 'bg-ink text-paper' : 'text-ink/60 hover:bg-paper'}`}>{l}</button>
          ))}
        </div>
      </div>

      <Erro mensagem={erro} onTentar={carregar} />

      {loading && !lista.length ? <Carregando linhas={5} /> : lista.length === 0 ? (
        <EstadoVazio Icone={Bot} titulo="Ainda ninguém usou a Tecnocrata" texto="Os rascunhos aparecem aqui assim que um utilizador começar a conversar em /tecnocrata no site." />
      ) : filtrados.length === 0 ? (
        <EstadoVazio Icone={Search} titulo="Nenhum rascunho com estes filtros" accao="Ver todos" onAccao={() => { setEstado('todos'); setQ('') }} />
      ) : (
        <div className="overflow-hidden border border-line bg-surface">
          <div className="admin-label hidden grid-cols-[minmax(220px,1.6fr)_1fr_140px_1fr_120px_24px] gap-4 border-b border-line bg-paper px-5 py-3 text-ink/45 lg:grid">
            <span>Projecto</span><span>Utilizador</span><span>Progresso</span><span>Em falta</span><span>Actualizado</span><span />
          </div>
          {filtrados.map((r) => (
            <button key={r.id} type="button" onClick={() => setAberto(r)} className="grid w-full grid-cols-[1fr_20px] items-center gap-3 border-b border-line px-4 py-3.5 text-left transition-colors last:border-b-0 hover:bg-paper lg:grid-cols-[minmax(220px,1.6fr)_1fr_140px_1fr_120px_24px] lg:gap-4 lg:px-5">
              <span className="min-w-0">
                <span className="flex items-center gap-2"><span className="truncate text-sm font-semibold">{r.dados?.projecto || <span className="text-ink/40">Sem nome ainda</span>}</span><span className={`shrink-0 px-1.5 py-0.5 font-mono text-[9px] uppercase ${ESTADOS[r.estado]?.style}`}>{ESTADOS[r.estado]?.label}</span></span>
                <span className="mt-0.5 block truncate font-mono text-[11px] text-ink/45">{r.referencia}{r.dados?.equipa ? ` · ${r.dados.equipa}` : ''}</span>
                <span className="mt-1.5 block lg:hidden"><Progresso valor={r.progresso} /></span>
              </span>
              <span className="hidden truncate text-xs text-ink/60 lg:block">{r.user_nome || r.user_email}</span>
              <span className="hidden lg:block"><Progresso valor={r.progresso} /></span>
              <span className="hidden truncate text-xs text-ink/55 lg:block">{r.estado === 'submetido' ? '—' : (r.em_falta || []).map((k) => CAMPOS[k] || k).join(', ') || 'só vídeo e foto'}</span>
              <span className="hidden text-xs text-ink/55 lg:block">{tempoRelativo(r.actualizado_em)}</span>
              <ChevronRight size={18} className="text-ink/40" />
            </button>
          ))}
        </div>
      )}

      {aberto && <Detalhe r={aberto} onClose={() => setAberto(null)} />}
    </div>
  )
}
