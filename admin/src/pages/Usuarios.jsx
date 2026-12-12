import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bot, ChevronRight, Globe, History, MessageSquare, RefreshCw, Search, ShieldAlert, Users } from 'lucide-react'
import { api } from '../api.js'
import {
  BotoesExportar, Botao, CabecalhoPagina, Campo, Carregando, Erro, EstadoVazio, INPUT, Kpi, Modal, SeloTecnocrata,
  formatarData, tempoRelativo, useToast,
} from '../components/ui.jsx'

const ESTADO = { submetida: 'Nova', em_verificacao: 'Em análise', aprovada: 'Aprovada', rejeitada: 'Não seleccionada' }
const MUNICIPIOS = ['Belas', 'Cacuaco', 'Camama', 'Cazenga', 'Hoji ya Henda', 'Ingombotas', 'Kilamba', 'Kilamba Kiaxi', 'Maianga', 'Mulenvos', 'Mussulo', 'Rangel', 'Samba', 'Sambizanga', 'Talatona', 'Viana']

function Avatar({ user, tamanho = 'h-10 w-10' }) {
  if (user.foto_url) return <img src={user.foto_url} alt="" className={`${tamanho} shrink-0 border border-line object-cover`} />
  const iniciais = (user.nome && user.nome !== '—' ? user.nome : user.email || '?').split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase()
  return <span className={`flex ${tamanho} shrink-0 items-center justify-center bg-night font-mono text-[11px] font-bold text-brand`}>{iniciais}</span>
}

function PerfilEditavel({ id, perfil, onGuardado }) {
  const toast = useToast()
  const [f, setF] = useState({
    nome: perfil?.nome || '', whatsapp: perfil?.whatsapp || '', telefone: perfil?.telefone || '', municipio: perfil?.municipio || '',
    bio: perfil?.bio || '', contacto_preferido: perfil?.contacto_preferido || 'email', perfil_publico: Boolean(perfil?.perfil_publico),
  })
  const [busy, setBusy] = useState(false)
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }))

  async function guardar() {
    setBusy(true)
    try {
      const r = await api(`/users/${id}/perfil`, { method: 'PATCH', body: JSON.stringify(f) })
      onGuardado(r.perfil)
      toast('Perfil actualizado — a alteração já aparece no site.')
    } catch (e) {
      toast(e.message, 'erro')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo rotulo="Nome"><input className={INPUT} value={f.nome} onChange={(e) => set('nome', e.target.value)} /></Campo>
        <Campo rotulo="WhatsApp"><input className={INPUT} value={f.whatsapp} onChange={(e) => set('whatsapp', e.target.value)} /></Campo>
        <Campo rotulo="Telefone"><input className={INPUT} value={f.telefone} onChange={(e) => set('telefone', e.target.value)} /></Campo>
        <Campo rotulo="Município"><select className={INPUT} value={f.municipio} onChange={(e) => set('municipio', e.target.value)}><option value="">—</option>{MUNICIPIOS.map((m) => <option key={m}>{m}</option>)}</select></Campo>
        <Campo rotulo="Contacto preferido"><select className={INPUT} value={f.contacto_preferido} onChange={(e) => set('contacto_preferido', e.target.value)}><option value="email">Email</option><option value="whatsapp">WhatsApp</option><option value="plataforma">Mensagens na plataforma</option></select></Campo>
        <Campo rotulo="Perfil público"><select className={INPUT} value={f.perfil_publico ? 'sim' : 'nao'} onChange={(e) => set('perfil_publico', e.target.value === 'sim')}><option value="nao">Privado</option><option value="sim">Público</option></select></Campo>
        <Campo rotulo="Sobre" className="sm:col-span-2"><textarea rows={3} className={`${INPUT} py-2`} value={f.bio} onChange={(e) => set('bio', e.target.value)} /></Campo>
      </div>
      <Botao variante="primario" aCarregar={busy} onClick={guardar}>Guardar perfil</Botao>
    </div>
  )
}

function Detalhe({ resumo, onClose, onRemovido }) {
  const toast = useToast()
  const navigate = useNavigate()
  const [dados, setDados] = useState(null)
  const [erro, setErro] = useState('')
  const [aba, setAba] = useState('perfil')
  const [busy, setBusy] = useState('')

  useEffect(() => {
    api(`/users/${resumo.id}`).then(setDados).catch((e) => setErro(e.message))
  }, [resumo.id])

  async function apagar(tipo) {
    const msg = tipo === 'conta' ? 'ELIMINAR definitivamente a conta e todos os dados deste utilizador?' : 'Apagar TODOS os dados (candidaturas, fotos, mensagens, memória da Tecnocrata)? A conta fica activa.'
    if (!window.confirm(msg)) return
    setBusy(tipo)
    try {
      const r = await api(tipo === 'conta' ? `/users/${resumo.id}` : `/users/${resumo.id}/data`, { method: 'DELETE' })
      toast(r.mensagem)
      if (tipo === 'conta') onRemovido(resumo.id)
      onClose()
    } catch (e) {
      toast(e.message, 'erro')
    } finally {
      setBusy('')
    }
  }

  const u = dados?.utilizador || resumo
  const abas = [['perfil', 'Perfil'], ['candidaturas', `Candidaturas (${dados?.candidaturas?.length ?? resumo.n_candidaturas})`], ['tecnocrata', 'Tecnocrata'], ['actividade', 'Actividade']]

  return (
    <Modal aberto onFechar={onClose} etiqueta="conta / utilizador" titulo={u.nome}>
      <div className="flex flex-wrap items-center gap-4 border-b border-line px-5 py-4 sm:px-7">
        <Avatar user={u} tamanho="h-14 w-14" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm">{u.email}</p>
          <p className="mt-0.5 text-xs text-ink/50">Conta criada {formatarData(u.criado_em)} · último acesso {tempoRelativo(u.ultimo_login)} · {u.confirmado ? 'email confirmado' : 'email por confirmar'}</p>
        </div>
        <Botao Icone={MessageSquare} onClick={() => navigate(`/mensagens?u=${u.id}`)}>Mensagem{dados?.mensagens?.nao_lidas ? ` · ${dados.mensagens.nao_lidas}` : ''}</Botao>
      </div>
      <div className="flex overflow-x-auto border-b border-line px-5 sm:px-7" role="tablist">
        {abas.map(([id, l]) => (
          <button key={id} type="button" role="tab" aria-selected={aba === id} onClick={() => setAba(id)} className={`relative min-h-11 shrink-0 px-3 text-sm font-medium ${aba === id ? 'text-ink' : 'text-ink/50 hover:text-ink'}`}>
            {l}{aba === id && <span className="absolute inset-x-2 bottom-0 h-0.5 bg-brand text-night" />}
          </button>
        ))}
      </div>
      <div className="p-5 sm:p-7">
        <Erro mensagem={erro} />
        {!dados && !erro && <Carregando linhas={3} />}
        {dados && aba === 'perfil' && (
          <div className="space-y-6">
            <PerfilEditavel id={u.id} perfil={dados.perfil} onGuardado={(p) => setDados((d) => ({ ...d, perfil: p }))} />
            <div className="border-t border-line pt-5">
              <p className="admin-label flex items-center gap-1.5 text-erro"><ShieldAlert size={13} />Zona de perigo</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Botao aCarregar={busy === 'dados'} onClick={() => apagar('dados')} className="border-amber-500! text-amber-700! dark:text-amber-300!">Apagar dados</Botao>
                <Botao variante="perigo" aCarregar={busy === 'conta'} onClick={() => apagar('conta')}>Eliminar conta</Botao>
              </div>
            </div>
          </div>
        )}
        {dados && aba === 'candidaturas' && (
          dados.candidaturas.length === 0 ? <EstadoVazio compacto titulo="Só tem conta" texto="Este utilizador ainda não submeteu nenhuma candidatura." /> : (
            <ul className="space-y-3">
              {dados.candidaturas.map((c) => (
                <li key={c.referencia} className="border border-line">
                  <div className="flex flex-wrap items-start justify-between gap-2 p-4">
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] text-ink/45">{c.referencia} · v{c.versao || 1}</p>
                      <p className="mt-1 font-semibold">{c.projecto}</p>
                      <p className="text-xs text-ink/55">{c.area} · {c.municipio} · {formatarData(c.created_at)}</p>
                    </div>
                    <div className="flex items-center gap-2">{c.selo_tecnocrata && <SeloTecnocrata compacto />}<span className="bg-paper px-2 py-1 font-mono text-[10px] uppercase">{ESTADO[c.status] || c.status}</span></div>
                  </div>
                  {c.historico.length > 0 && (
                    <ol className="border-t border-line bg-paper px-4 py-3 text-xs">
                      {c.historico.map((h) => <li key={h.id} className="flex justify-between gap-3 py-1"><span>{h.evento}{h.status ? ` → ${ESTADO[h.status] || h.status}` : ''} · {h.autor_tipo}</span><span className="font-mono text-ink/45">{formatarData(h.criado_em, true)}</span></li>)}
                    </ol>
                  )}
                </li>
              ))}
            </ul>
          )
        )}
        {dados && aba === 'tecnocrata' && (
          <div className="space-y-4">
            <div className="border border-line bg-paper p-4">
              <p className="admin-label flex items-center gap-1.5 text-ink/50"><Bot size={13} />Memória persistente</p>
              {dados.memoria ? (
                <>
                  <p className="mt-2 text-sm leading-relaxed">{dados.memoria.resumo || '—'}</p>
                  <p className="mt-2 font-mono text-[10px] text-ink/45">{dados.memoria.total_sessoes} sessões · actualizada {tempoRelativo(dados.memoria.actualizado_em)}</p>
                </>
              ) : <p className="mt-2 text-sm text-ink/55">Ainda não conversou com a Tecnocrata.</p>}
            </div>
            {dados.rascunhos.length > 0 && (
              <ul className="divide-y divide-line border border-line">
                {dados.rascunhos.map((r) => (
                  <li key={r.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                    <span className="font-mono text-xs">{r.referencia}</span>
                    <span className="flex-1 text-xs text-ink/55">{r.estado} · {r.progresso}% · {tempoRelativo(r.actualizado_em)}</span>
                    <div className="h-1.5 w-20 bg-line"><div className="h-full bg-brand text-night" style={{ width: `${r.progresso}%` }} /></div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        {dados && aba === 'actividade' && (
          dados.auditoria.length === 0 ? <EstadoVazio compacto Icone={History} titulo="Sem actividade registada" /> : (
            <ul className="divide-y divide-line border border-line text-sm">
              {dados.auditoria.map((a) => (
                <li key={a.id} className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-2.5">
                  <span><span className="font-mono text-xs">{a.accao}</span> · <span className="text-ink/60">{a.actor_nome || a.actor}</span></span>
                  <span className="font-mono text-[11px] text-ink/45">{formatarData(a.criado_em, true)}</span>
                </li>
              ))}
            </ul>
          )
        )}
      </div>
    </Modal>
  )
}

export default function Usuarios() {
  const [users, setUsers] = useState([])
  const [erro, setErro] = useState('')
  const [loading, setLoading] = useState(true)
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState('todos')
  const [seleccionado, setSeleccionado] = useState(null)

  const carregar = useCallback(() => {
    setLoading(true)
    api('/users').then((j) => { setUsers(j.users); setErro('') }).catch((e) => setErro(e.message)).finally(() => setLoading(false))
  }, [])
  useEffect(() => { carregar() }, [carregar])

  const visiveis = useMemo(() => {
    const q = busca.trim().toLowerCase()
    return users.filter((u) => (!q || `${u.nome} ${u.email} ${u.whatsapp || ''}`.toLowerCase().includes(q))
      && (filtro === 'todos' || (filtro === 'com' && u.n_candidaturas > 0) || (filtro === 'sem' && u.n_candidaturas === 0) || (filtro === 'selo' && u.n_selo > 0) || (filtro === 'publico' && u.perfil_publico)))
  }, [users, busca, filtro])

  const com = users.filter((u) => u.n_candidaturas > 0).length
  const colunas = [
    { chave: 'nome', titulo: 'Nome' }, { chave: 'email', titulo: 'Email' }, { chave: 'whatsapp', titulo: 'WhatsApp' },
    { chave: 'municipio', titulo: 'Município' }, { chave: 'n_candidaturas', titulo: 'Candidaturas', largura: 24 },
    { chave: 'n_selo', titulo: 'Com selo', largura: 18 }, { chave: 'criado_em', titulo: 'Criado em', formato: (v) => formatarData(v) },
    { chave: 'ultimo_login', titulo: 'Último login', formato: (v) => formatarData(v) },
  ]
  const FILTROS = [['todos', 'Todos'], ['com', 'Com candidaturas'], ['sem', 'Só conta'], ['selo', 'Com selo'], ['publico', 'Perfil público']]

  return (
    <div className="panel-rise space-y-5">
      <CabecalhoPagina numero="05" etiqueta="contas" titulo="Utilizadores" descricao="Perfis sincronizados com o site: contactos, candidaturas, memória da Tecnocrata e actividade.">
        <Botao Icone={RefreshCw} aCarregar={loading && users.length > 0} onClick={carregar}>Actualizar</Botao>
        <BotoesExportar nome="utilizadores" titulo="Utilizadores" subtitulo={`${visiveis.length} contas`} colunas={colunas} linhas={visiveis} resumo={[['Contas', users.length], ['Com candidaturas', com], ['Só conta', users.length - com]]} />
      </CabecalhoPagina>

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4 lg:gap-3">
        <Kpi destaque rotulo="Total de contas" valor={users.length} Icone={Users} />
        <Kpi rotulo="Com candidaturas" valor={com} dica={`${users.length ? Math.round((com / users.length) * 100) : 0}% das contas`} />
        <Kpi rotulo="Com selo Tecnocrata" valor={users.filter((u) => u.n_selo > 0).length} tom="amarelo" />
        <Kpi rotulo="Perfil público" valor={users.filter((u) => u.perfil_publico).length} Icone={Globe} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[240px] flex-1 sm:max-w-sm">
          <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink/35" />
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Procurar por nome, email ou WhatsApp…" className={`${INPUT} pl-9`} />
        </div>
        <div className="flex flex-wrap border border-line bg-surface">
          {FILTROS.map(([id, l]) => (
            <button key={id} type="button" onClick={() => setFiltro(id)} aria-pressed={filtro === id} className={`min-h-10 px-3 font-mono text-[10px] tracking-[0.08em] uppercase ${filtro === id ? 'bg-ink text-paper' : 'text-ink/60 hover:bg-paper'}`}>{l}</button>
          ))}
        </div>
      </div>

      <Erro mensagem={erro} onTentar={carregar} />

      {loading && !users.length ? <Carregando linhas={6} /> : users.length === 0 ? (
        <EstadoVazio Icone={Users} titulo="Ainda não há contas" texto="As contas criadas no site aparecem aqui com o seu histórico." />
      ) : visiveis.length === 0 ? (
        <EstadoVazio Icone={Search} titulo="Nenhuma conta encontrada" texto="Ajusta a pesquisa ou o filtro." accao="Ver todas" onAccao={() => { setBusca(''); setFiltro('todos') }} />
      ) : (
        <div className="overflow-hidden border border-line bg-surface">
          <div className="admin-label hidden grid-cols-[minmax(240px,2fr)_1fr_1fr_120px_24px] gap-4 border-b border-line bg-paper px-5 py-3 text-ink/45 lg:grid">
            <span>Utilizador</span><span>Criado em</span><span>Último acesso</span><span className="text-right">Candidaturas</span><span />
          </div>
          {visiveis.map((u) => (
            <button key={u.id} type="button" onClick={() => setSeleccionado(u)} className="grid w-full grid-cols-[1fr_20px] items-center gap-3 border-b border-line px-4 py-3.5 text-left transition-colors last:border-b-0 hover:bg-paper lg:grid-cols-[minmax(240px,2fr)_1fr_1fr_120px_24px] lg:gap-4 lg:px-5">
              <span className="flex min-w-0 items-center gap-3">
                <Avatar user={u} />
                <span className="min-w-0">
                  <span className="flex items-center gap-2 truncate text-sm font-semibold">{u.nome}{u.n_selo > 0 && <SeloTecnocrata compacto />}</span>
                  <span className="block truncate text-xs text-ink/55">{u.email}{u.municipio ? ` · ${u.municipio}` : ''}</span>
                </span>
              </span>
              <span className="hidden text-xs text-ink/60 lg:block">{formatarData(u.criado_em)}</span>
              <span className="hidden text-xs text-ink/60 lg:block">{tempoRelativo(u.ultimo_login)}</span>
              <span className="hidden text-right text-sm font-semibold lg:block">{u.n_candidaturas || <span className="text-xs font-normal text-ink/40">só conta</span>}</span>
              <ChevronRight size={18} className="text-ink/40" />
            </button>
          ))}
        </div>
      )}

      {seleccionado && <Detalhe resumo={seleccionado} onClose={() => setSeleccionado(null)} onRemovido={(id) => setUsers((l) => l.filter((u) => u.id !== id))} />}
    </div>
  )
}
