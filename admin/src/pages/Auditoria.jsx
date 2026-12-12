import { useCallback, useEffect, useMemo, useState } from 'react'
import { Bot, History, RefreshCw, Search, Shield, User } from 'lucide-react'
import { api } from '../api.js'
import { AvisoMigracao, BotoesExportar, Botao, CabecalhoPagina, Campo, Carregando, Erro, EstadoVazio, INPUT, formatarData, tempoRelativo } from '../components/ui.jsx'

const ACCOES = {
  'candidatura.estado': 'Mudou o estado de uma candidatura',
  'candidatura.nota': 'Escreveu nota numa candidatura',
  'candidatura.lote': 'Acção em massa em candidaturas',
  'candidatura.apagar': 'Apagou uma candidatura',
  'candidatura.criar': 'Submeteu uma candidatura',
  'perfil.actualizar': 'Actualizou um perfil',
  'mensagem.enviar': 'Enviou uma mensagem',
  'utilizador.apagar_dados': 'Apagou dados de um utilizador',
  'utilizador.eliminar': 'Eliminou uma conta',
  'site.editar': 'Editou o conteúdo do site',
  'site.upload': 'Enviou um ficheiro para o site',
  'sessao.entrar': 'Entrou no painel',
  'tecnocrata.reiniciar': 'Recomeçou um rascunho com a Tecnocrata',
  'tecnocrata.video_falhou': 'Falhou o envio de vídeo',
  'votacao.editar': 'Editou a montra de um projecto (Voto)',
  'votacao.publicado': 'Publicou um projecto na votação',
  'votacao.oculto': 'Escondeu um projecto da votação',
  'votacao.rascunho': 'Voltou um projecto da votação a rascunho',
  'votacao.config': 'Mudou a configuração da votação',
  'atendimento_ia.ligar': 'Ligou o atendimento por IA nas mensagens',
  'atendimento_ia.desligar': 'Desligou o atendimento por IA nas mensagens',
}
const ACTORES = { admin: { label: 'Admin', Icon: Shield, style: 'bg-night text-white' }, utilizador: { label: 'Utilizador', Icon: User, style: 'bg-ink/10 text-ink' }, tecnocrata: { label: 'Tecnocrata', Icon: Bot, style: 'bg-brand text-night' }, sistema: { label: 'Sistema', Icon: History, style: 'bg-ink/10 text-ink' } }

function resumoDetalhes(d = {}) {
  const partes = []
  if (d.de && d.para) partes.push(`${d.de} → ${d.para}`)
  else if (d.status) partes.push(`→ ${d.status}`)
  if (d.nota) partes.push(`“${String(d.nota).slice(0, 80)}”`)
  if (d.campos?.length) partes.push(`campos: ${d.campos.join(', ')}`)
  if (d.referencias?.length) partes.push(`${d.referencias.length} refs`)
  if (d.selo) partes.push('selo Tecnocrata')
  if (d.origem) partes.push(`origem: ${d.origem}`)
  if (d.tentativas) partes.push(`tentativa ${d.tentativas}`)
  return partes.join(' · ')
}

export default function Auditoria() {
  const [eventos, setEventos] = useState([])
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState('')
  const [migracao, setMigracao] = useState(false)
  const [f, setF] = useState({ actor_tipo: 'todos', accao: 'todas', de: '', ate: '', q: '' })
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }))

  const carregar = useCallback(() => {
    setLoading(true)
    const p = new URLSearchParams({ limite: '500' })
    if (f.actor_tipo !== 'todos') p.set('actor_tipo', f.actor_tipo)
    if (f.accao !== 'todas') p.set('accao', f.accao)
    if (f.de) p.set('de', new Date(`${f.de}T00:00:00`).toISOString())
    if (f.ate) p.set('ate', new Date(`${f.ate}T23:59:59`).toISOString())
    if (f.q.trim()) p.set('q', f.q.trim())
    api(`/auditoria?${p}`).then((r) => { setEventos(r.eventos); setMigracao(Boolean(r.migracao_pendente)); setErro('') }).catch((e) => setErro(e.message)).finally(() => setLoading(false))
  }, [f])

  useEffect(() => {
    const t = setTimeout(carregar, 250)
    return () => clearTimeout(t)
  }, [carregar])

  const porDia = useMemo(() => {
    const grupos = []
    for (const e of eventos) {
      const dia = new Date(e.criado_em).toLocaleDateString('pt-PT', { weekday: 'long', day: '2-digit', month: 'long' })
      const g = grupos[grupos.length - 1]
      if (g?.dia === dia) g.itens.push(e)
      else grupos.push({ dia, itens: [e] })
    }
    return grupos
  }, [eventos])

  const colunas = [
    { chave: 'criado_em', titulo: 'Quando', formato: (v) => formatarData(v, true), largura: 34 },
    { chave: 'actor_tipo', titulo: 'Tipo', largura: 22 },
    { chave: (e) => e.actor_nome || e.actor, titulo: 'Quem' },
    { chave: 'accao', titulo: 'Acção', formato: (v) => ACCOES[v] || v },
    { chave: (e) => `${e.alvo_tipo || ''} ${e.alvo_id || ''}`.trim(), titulo: 'Alvo' },
    { chave: (e) => resumoDetalhes(e.detalhes), titulo: 'Detalhes' },
  ]

  return (
    <div className="panel-rise space-y-5">
      <CabecalhoPagina numero="07" etiqueta="segurança" titulo="Auditoria" descricao="Quem alterou o quê e quando — admins, utilizadores e a Tecnocrata.">
        <Botao Icone={RefreshCw} aCarregar={loading && eventos.length > 0} onClick={carregar}>Actualizar</Botao>
        <BotoesExportar nome="auditoria" titulo="Log de auditoria" subtitulo={`${eventos.length} eventos`} colunas={colunas} linhas={eventos} />
      </CabecalhoPagina>
      <AvisoMigracao activo={migracao} />

      <div className="grid gap-3 border border-line bg-surface p-3 sm:grid-cols-2 lg:grid-cols-5">
        <Campo rotulo="Procurar" className="lg:col-span-2">
          <div className="relative"><Search size={14} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink/35" /><input value={f.q} onChange={(e) => set('q', e.target.value)} placeholder="email, nome, referência…" className={`${INPUT} pl-8`} /></div>
        </Campo>
        <Campo rotulo="Quem"><select value={f.actor_tipo} onChange={(e) => set('actor_tipo', e.target.value)} className={INPUT}><option value="todos">Todos</option>{Object.entries(ACTORES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></Campo>
        <Campo rotulo="Acção"><select value={f.accao} onChange={(e) => set('accao', e.target.value)} className={INPUT}><option value="todas">Todas</option><option value="candidatura">Candidaturas</option><option value="perfil">Perfis</option><option value="mensagem">Mensagens</option><option value="utilizador">Contas</option><option value="site">Site</option><option value="sessao">Sessões</option><option value="tecnocrata">Tecnocrata</option></select></Campo>
        <div className="grid grid-cols-2 gap-2">
          <Campo rotulo="Desde"><input type="date" value={f.de} onChange={(e) => set('de', e.target.value)} className={INPUT} /></Campo>
          <Campo rotulo="Até"><input type="date" value={f.ate} onChange={(e) => set('ate', e.target.value)} className={INPUT} /></Campo>
        </div>
      </div>

      <Erro mensagem={erro} onTentar={carregar} />

      {loading && !eventos.length ? <Carregando linhas={6} /> : eventos.length === 0 ? (
        <EstadoVazio Icone={History} titulo="Sem eventos para mostrar" texto="As acções no painel e no site passam a ficar registadas aqui automaticamente." />
      ) : (
        <div className="space-y-6">
          {porDia.map((g) => (
            <section key={g.dia}>
              <p className="admin-label mb-2 text-ink/45">{g.dia}</p>
              <ul className="divide-y divide-line border border-line bg-surface">
                {g.itens.map((e) => {
                  const actor = ACTORES[e.actor_tipo] || ACTORES.sistema
                  const det = resumoDetalhes(e.detalhes)
                  return (
                    <li key={e.id} className="flex flex-wrap items-start gap-3 px-4 py-3 sm:flex-nowrap">
                      <span className={`flex h-8 w-8 shrink-0 items-center justify-center ${actor.style}`} title={actor.label}><actor.Icon size={14} /></span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm"><span className="font-semibold">{e.actor_nome || e.actor || actor.label}</span> <span className="text-ink/70">{(ACCOES[e.accao] || e.accao).toLowerCase()}</span>{e.alvo_id && <span className="font-mono text-xs text-ink/55"> · {e.alvo_id}</span>}</p>
                        {det && <p className="mt-0.5 truncate text-xs text-ink/50">{det}</p>}
                      </div>
                      <span className="shrink-0 font-mono text-[11px] text-ink/45" title={formatarData(e.criado_em, true)}>{tempoRelativo(e.criado_em)}</span>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
