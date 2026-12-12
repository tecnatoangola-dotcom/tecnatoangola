import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  Activity,
  AlertTriangle,
  BadgeCheck,
  Calendar,
  FileSearch,
  Filter,
  Globe,
  Hourglass,
  Inbox,
  MessageCircle,
  Search,
  Send,
  Ticket,
  Timer,
  TrendingUp,
  UserPlus,
  Users,
} from 'lucide-react'
import { api } from '../api.js'
import { BotoesExportar, Carregando, Erro } from '../components/ui.jsx'

const MUNICIPIOS = [
  'Belas',
  'Cacuaco',
  'Camama',
  'Cazenga',
  'Hoji ya Henda',
  'Ingombotas',
  'Kilamba',
  'Kilamba Kiaxi',
  'Maianga',
  'Mulenvos',
  'Mussulo',
  'Rangel',
  'Samba',
  'Sambizanga',
  'Talatona',
  'Viana',
]

const ESTADO_CORES = {
  submetida: '#FFA000',
  em_verificacao: '#3B82F6',
  aprovada: '#22C55E',
  rejeitada: '#EF4444',
}

const ESTADO_LABELS = {
  submetida: 'Enviadas',
  em_verificacao: 'Em verificação',
  aprovada: 'Aprovadas',
  rejeitada: 'Rejeitadas',
}

const URGENCIA = {
  alta: 'bg-red-100 text-red-800 border-red-200',
  media: 'bg-amber-100 text-amber-800 border-amber-200',
  baixa: 'bg-surface text-ink/55 border-line',
}

/* Cartão pequeno e denso — identidade do hero (label mono + número forte) */
function Mini({ label, value, hint, tone = 'light', Icon }) {
  return (
    <div
      className={`border px-3 py-2.5 transition-colors hover:border-ink/35 ${
        tone === 'dark' ? 'border-night bg-night text-white' : 'border-line bg-surface'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className={`admin-label ${tone === 'dark' ? 'text-white/50' : 'text-ink/45'}`}>{label}</p>
        {Icon && (
          <Icon
            aria-hidden="true"
            size={14}
            strokeWidth={1.8}
            className={`mt-0.5 shrink-0 ${tone === 'dark' ? 'text-white/40' : 'text-ink/30'}`}
          />
        )}
      </div>
      <p className="mt-1 font-display text-xl leading-none font-bold tracking-[-0.03em]">
        {value}
      </p>
      {hint && (
        <p className={`mt-1 text-[10px] ${tone === 'dark' ? 'text-white/50' : 'text-ink/50'}`}>
          {hint}
        </p>
      )}
    </div>
  )
}

/* Funil de conversão (Sales Ops): cada etapa do engagement mensal */
function Funnel({ funil }) {
  const steps = [
    { label: 'Visitantes (30d)', value: funil.visitantes },
    { label: 'Contactos (registo + WhatsApp)', value: funil.contactos },
    { label: 'Candidaturas enviadas', value: funil.candidaturas },
    { label: 'Em verificação', value: funil.em_verificacao },
    { label: 'Aprovadas', value: funil.aprovadas },
  ]
  const max = Math.max(1, ...steps.map((s) => s.value))

  return (
    <div className="border border-line bg-surface p-4 lg:p-5">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold tracking-[-0.02em]">
          <Filter aria-hidden="true" size={13} strokeWidth={1.8} className="text-ink/40" />
          Funil de conversão
        </h2>
        <p className="admin-label text-ink/40">últimos 30 dias</p>
      </div>
      <ul className="space-y-2">
        {steps.map((step, index) => {
          const previous = index > 0 ? steps[index - 1].value : null
          const pctStep = previous ? Math.round((step.value / Math.max(1, previous)) * 100) : null
          const pctTotal = Math.round((step.value / Math.max(1, funil.visitantes)) * 100)
          return (
            <li key={step.label}>
              <div className="flex items-baseline justify-between gap-2 text-[11px]">
                <span className="text-ink/70">
                  <span className="mr-1.5 font-mono text-[10px] text-ink/35">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  {step.label}
                </span>
                <span className="shrink-0 font-mono text-[10px] text-ink/50">
                  {step.value}
                  {pctStep !== null && <span className="ml-1.5 text-brand-deep">{pctStep}%</span>}
                  <span className="ml-1.5 text-ink/30">{pctTotal}%</span>
                </span>
              </div>
              <div className="mt-1 h-2.5 w-full bg-paper">
                <div
                  className="h-full bg-ink transition-[width] duration-500"
                  style={{
                    width: `${Math.max(2, (step.value / max) * 100)}%`,
                    backgroundColor: index === steps.length - 1 ? '#22C55E' : undefined,
                  }}
                />
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/* Fila de trabalho: pendentes com idade e próxima acção */
/* Selo Tecnocrata + estado médio das candidaturas */
function SeloEstado({ selo, estado }) {
  if (!selo || !estado) return null
  const barras = [
    { label: 'Pendentes', valor: estado.pendente, cor: '#FFA000' },
    { label: 'Aprovadas', valor: estado.aprovada, cor: '#22C55E' },
    { label: 'Não seleccionadas', valor: estado.rejeitada, cor: '#EF4444' },
  ]
  return (
    <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
      <div className="relative overflow-hidden border border-brand bg-brand p-5 text-night">
        <svg viewBox="0 0 24 24" className="absolute -top-6 -right-6 h-36 w-36 opacity-15" fill="currentColor" aria-hidden="true"><path d="M12 2l2.2 6.1L20 6l-3.4 5.3L22 14l-6.1.9L15 22l-3-5.6L9 22l-.9-7.1L2 14l5.4-2.7L4 6l5.8 2.1z" /></svg>
        <p className="admin-label text-night/60">Selo Tecnocrata</p>
        <div className="mt-2 flex items-end gap-3">
          <p className="font-display text-5xl leading-none font-bold tracking-[-0.05em]">{selo.total}</p>
          <p className="pb-1 text-sm font-medium">candidaturas · {selo.percentagem}% do total</p>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
          <div className="bg-night/10 p-2.5"><p className="font-mono text-[10px] uppercase opacity-70">No mês</p><p className="mt-1 text-lg font-bold">{selo.mes}</p></div>
          <div className="bg-night/10 p-2.5"><p className="font-mono text-[10px] uppercase opacity-70">Pendentes</p><p className="mt-1 text-lg font-bold">{selo.pendentes}</p></div>
          <div className="bg-night/10 p-2.5"><p className="font-mono text-[10px] uppercase opacity-70">Aprovadas</p><p className="mt-1 text-lg font-bold">{selo.aprovadas}</p></div>
        </div>
        <div className="mt-4 h-16">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={selo.serie} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
              <Bar dataKey="formulario" stackId="a" fill="rgba(18,19,18,0.25)" />
              <Bar dataKey="selo" stackId="a" fill="#121312" />
              <Tooltip cursor={{ fill: 'rgba(0,0,0,0.06)' }} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-1 font-mono text-[10px] uppercase opacity-60">30 dias · escuro = com selo</p>
      </div>
      <div className="border border-line bg-surface p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-sm font-semibold tracking-[-0.02em]">Estado médio das candidaturas</h2>
          <p className="admin-label text-ink/40">{estado.decididas} decididas</p>
        </div>
        <div className="mt-4 flex h-3 w-full overflow-hidden bg-paper">
          {barras.map((b) => <div key={b.label} style={{ width: `${b.valor}%`, backgroundColor: b.cor }} title={`${b.label}: ${b.valor}%`} />)}
        </div>
        <ul className="mt-4 space-y-2.5">
          {barras.map((b) => (
            <li key={b.label} className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-2"><span className="h-2.5 w-2.5" style={{ backgroundColor: b.cor }} />{b.label}</span>
              <span className="font-mono font-semibold">{b.valor}%</span>
            </li>
          ))}
        </ul>
        <div className="mt-5 border-t border-line pt-4">
          <p className="admin-label text-ink/45">Tempo médio até à decisão</p>
          <p className="mt-1 font-display text-3xl font-bold tracking-[-0.04em]">{estado.dias_ate_decisao === null ? '—' : `${estado.dias_ate_decisao} dias`}</p>
        </div>
      </div>
    </div>
  )
}

function Pendentes({ pendentes }) {
  if (!pendentes?.length) {
    return (
      <div className="flex h-full flex-col items-center justify-center border border-dashed border-line bg-surface p-6 text-center">
        <p className="font-display text-lg font-bold">Fila vazia</p>
        <p className="mt-1 text-xs text-ink/55">
          Nenhuma candidatura pendente de acção. Tudo em dia.
        </p>
      </div>
    )
  }

  return (
    <div className="border border-line bg-surface">
      <div className="flex items-baseline justify-between gap-3 border-b border-line px-4 py-3">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold tracking-[-0.02em]">
          <Inbox aria-hidden="true" size={13} strokeWidth={1.8} className="text-ink/40" />
          Próximas acções
        </h2>
        <Link
          to="/candidaturas"
          className="admin-label text-brand-deep hover:text-ink"
        >
          abrir fila →
        </Link>
      </div>
      <ul className="divide-y divide-line">
        {pendentes.map((p) => (
          <li
            key={p.referencia}
            className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-paper"
          >
            <span
              className={`inline-flex shrink-0 items-center border px-1.5 py-0.5 font-mono text-[10px] tracking-[0.05em] uppercase ${URGENCIA[p.urgencia] || URGENCIA.baixa}`}
            >
              {p.dias}d
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold">
                {p.equipa || p.projecto || p.referencia}
                {p.selo && <span className="ml-1.5 bg-brand px-1 py-px font-mono text-[9px] text-night uppercase">selo</span>}
              </p>
              <p className="truncate text-[11px] text-ink/50">
                <span className="font-mono">{p.referencia}</span>
                {' · '}
                {p.proxima}
              </p>
            </div>
            <span
              className={`admin-label hidden shrink-0 sm:inline ${
                p.status === 'submetida' ? 'text-brand-deep' : 'text-blue-700'
              }`}
            >
              {p.status === 'submetida' ? 'verificar' : 'decidir'}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function Dashboard() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(() => {
    api('/dashboard')
      .then((json) => {
        setData(json)
        setError('')
      })
      .catch((err) => setError(err.message))
  }, [])

  useEffect(() => {
    load()
    const interval = setInterval(load, 30_000)
    return () => clearInterval(interval)
  }, [load])

  if (error && !data) return <Erro mensagem={error} onTentar={load} />

  if (!data) return <Carregando linhas={5} />

  const { cards, serie, por_estado, por_municipio, por_area, funil, pendentes } = data

  const estadoData = Object.entries(por_estado).map(([status, value]) => ({
    name: ESTADO_LABELS[status] || status,
    status,
    value,
  }))
  const areaData = Object.entries(por_area)
    .map(([area, value]) => ({ area: area.length > 18 ? area.slice(0, 18) + '…' : area, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 7)

  const heatMax = Math.max(1, ...MUNICIPIOS.map((m) => por_municipio[m] || 0))

  return (
    <div className="panel-rise space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="admin-label text-brand-deep">01 / visão geral</p>
          <h1 className="mt-2 text-3xl font-bold tracking-[-0.05em] lg:text-4xl">
            Operação TECNATO
          </h1>
          <p className="mt-1 text-sm text-ink/60">
            Acompanha a participação e decide onde agir primeiro.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <BotoesExportar
            nome="visao-geral"
            titulo="Visão geral da operação"
            subtitulo="indicadores actuais"
            colunas={[{ chave: 'i', titulo: 'Indicador' }, { chave: 'v', titulo: 'Valor' }]}
            linhas={[
              ...Object.entries(cards).map(([i, v]) => ({ i: i.replaceAll('_', ' '), v })),
              ...(data.selo ? [{ i: 'com selo tecnocrata', v: data.selo.total }, { i: 'selo (% do total)', v: `${data.selo.percentagem}%` }] : []),
              ...(data.estado_medio ? [{ i: 'pendentes (%)', v: `${data.estado_medio.pendente}%` }, { i: 'aprovadas (%)', v: `${data.estado_medio.aprovada}%` }, { i: 'rejeitadas (%)', v: `${data.estado_medio.rejeitada}%` }, { i: 'dias até decisão', v: data.estado_medio.dias_ate_decisao ?? '—' }] : []),
            ]}
            resumo={[['Candidaturas', cards.submetidas_total], ['Com selo', data.selo?.total ?? 0], ['Contas', cards.registados_total]]}
          />
          <Link
            to="/candidaturas"
            className="inline-flex min-h-9 items-center bg-ink px-4 font-mono text-[10px] tracking-[0.1em] text-paper uppercase hover:bg-ink-soft"
          >
            Ver candidaturas
          </Link>
          <button
            type="button"
            onClick={load}
            className="min-h-9 border border-ink/20 bg-surface px-4 font-mono text-[10px] tracking-[0.1em] uppercase hover:border-ink"
          >
            Actualizar
          </button>
        </div>
      </div>

      {/* Cartões pequenos — KPIs densos */}
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6 lg:gap-3">
        <Mini label="Online agora" value={cards.online} hint="últimos 3 min" tone="dark" Icon={Activity} />
        <Mini
          label="Submetidas"
          value={cards.submetidas_total}
          hint={`+${cards.submetidas_mes} no mês`}
          Icon={Send}
        />
        <Mini label="Por verificar" value={cards.submetidas_estado} hint="estado: nova" Icon={Search} />
        <Mini label="Em análise" value={cards.em_verificacao} hint="em verificação" Icon={FileSearch} />
        <Mini
          label="Aprovadas"
          value={cards.aprovadas}
          hint={`${cards.rejeitadas} rejeitadas`}
          Icon={BadgeCheck}
        />
        <Mini
          label="Conversão"
          value={`${
            cards.visitantes_mes
              ? Math.round((cards.conversao_mes / cards.visitantes_mes) * 100)
              : 0
          }%`}
          hint={`${cards.conversao_mes}/${cards.visitantes_mes} no mês`}
          Icon={TrendingUp}
        />
        <Mini label="Contas" value={cards.registados_total} hint={`+${cards.registados_mes} no mês`} Icon={UserPlus} />
        <Mini label="WhatsApp" value={cards.whatsapp_mes} hint="últimos 30 dias" Icon={MessageCircle} />
        <Mini label="Sem acção" value={cards.sem_accao_mes} hint={`de ${cards.visitantes_mes} vis.`} Icon={AlertTriangle} />
        <Mini
          label="Ticket aberto"
          value={pendentes?.length || 0}
          hint="pendentes na fila"
          Icon={Ticket}
        />
        <Mini
          label="SLA > 7 dias"
          value={pendentes?.filter((p) => p.dias >= 7).length || 0}
          hint="prioridade alta"
          Icon={Timer}
        />
        <Mini
          label="Média de idade"
          value={
            pendentes?.length
              ? `${Math.round(pendentes.reduce((acc, p) => acc + p.dias, 0) / pendentes.length)}d`
              : '—'
          }
          hint="das pendentes"
          Icon={Hourglass}
        />
      </div>

      <SeloEstado selo={data.selo} estado={data.estado_medio} />

      {/* Acessos ao site — diário, semanal, mensal e total */}
      <div className="border border-line bg-surface p-4 lg:p-5">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 className="text-sm font-semibold tracking-[-0.02em]">Acessos ao site</h2>
          <p className="admin-label text-ink/40">visitas registadas</p>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="border border-line bg-paper p-4">
            <div className="flex items-center justify-between">
              <p className="text-2xl font-bold tracking-[-0.04em]">{cards.acessos_dia ?? 0}</p>
              <Calendar size={16} className="text-ink/30" strokeWidth={1.8} aria-hidden="true" />
            </div>
            <p className="mt-1 text-[11px] text-ink/55">Acessos hoje</p>
          </div>
          <div className="border border-line bg-paper p-4">
            <div className="flex items-center justify-between">
              <p className="text-2xl font-bold tracking-[-0.04em]">{cards.acessos_semana ?? 0}</p>
              <Activity size={16} className="text-ink/30" strokeWidth={1.8} aria-hidden="true" />
            </div>
            <p className="mt-1 text-[11px] text-ink/55">Acessos (7 dias)</p>
          </div>
          <div className="border border-line bg-paper p-4">
            <div className="flex items-center justify-between">
              <p className="text-2xl font-bold tracking-[-0.04em]">{cards.acessos_mes ?? 0}</p>
              <Globe size={16} className="text-ink/30" strokeWidth={1.8} aria-hidden="true" />
            </div>
            <p className="mt-1 text-[11px] text-ink/55">Acessos (30 dias)</p>
          </div>
          <div className="border border-l-4 border-line border-l-brand bg-paper p-4">
            <div className="flex items-center justify-between">
              <p className="text-2xl font-bold tracking-[-0.04em]">{cards.acessos_total ?? 0}</p>
              <Users size={16} className="text-ink/30" strokeWidth={1.8} aria-hidden="true" />
            </div>
            <p className="mt-1 text-[11px] text-ink/55">Acessos totais</p>
          </div>
        </div>
      </div>

      {/* Sales Ops: funil + fila de acções */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Funnel funil={funil || cards} />
        <Pendentes pendentes={pendentes} />
      </div>

      <div className="border border-line bg-surface p-4 lg:p-5">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 className="text-sm font-semibold tracking-[-0.02em]">Últimos 30 dias</h2>
          <p className="admin-label text-ink/40">candidaturas · registos · whatsapp</p>
        </div>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={serie} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E6E4DE" />
              <XAxis
                dataKey="dia"
                tick={{ fontSize: 10 }}
                interval={Math.max(0, Math.ceil(serie.length / 6) - 1)}
              />
              <YAxis allowDecimals={false} tick={{ fontSize: 10 }} width={32} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Line type="monotone" dataKey="candidaturas" stroke="#0B0B0B" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="registos" stroke="#FFA000" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="whatsapp" stroke="#22C55E" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="border border-line bg-surface p-4 lg:p-5">
          <h2 className="mb-3 text-sm font-semibold tracking-[-0.02em]">Estados das candidaturas</h2>
          {estadoData.length === 0 ? (
            <div className="flex h-56 items-center justify-center border border-dashed border-line text-xs text-ink/50">
              Ainda sem candidaturas registadas.
            </div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={estadoData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={85}>
                    {estadoData.map((entry) => (
                      <Cell key={entry.name} fill={ESTADO_CORES[entry.status] || '#999'} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="border border-line bg-surface p-4 lg:p-5">
          <h2 className="mb-3 text-sm font-semibold tracking-[-0.02em]">Candidaturas por área</h2>
          {areaData.length === 0 ? (
            <div className="flex h-56 items-center justify-center border border-dashed border-line text-xs text-ink/50">
              Ainda sem áreas representadas.
            </div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={areaData} layout="vertical" margin={{ left: 0, right: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E6E4DE" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10 }} />
                  <YAxis type="category" dataKey="area" width={100} tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Bar dataKey="value" fill="#FFA000" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div className="border border-line bg-surface p-4 lg:p-5">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 className="text-sm font-semibold tracking-[-0.02em]">Mapa de calor — municípios</h2>
          <p className="admin-label text-ink/40">
            {Object.values(por_municipio).reduce((a, b) => a + b, 0)} candidaturas
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-9">
          {MUNICIPIOS.map((municipio) => {
            const count = por_municipio[municipio] || 0
            const intensity = count / heatMax
            return (
              <div
                key={municipio}
                className="border border-line p-2 text-center"
                style={{
                  backgroundColor: `rgba(255, 160, 0, ${0.12 + intensity * 0.85})`,
                }}
              >
                <p className="font-display text-base font-bold">{count}</p>
                <p className="mt-0.5 text-[10px] leading-tight font-medium text-ink/70">{municipio}</p>
              </div>
            )
          })}
        </div>
        <div className="mt-3 flex items-center justify-end gap-2 text-[10px] text-ink/50">
          <span>menos</span>
          <span className="h-2.5 w-20 bg-gradient-to-r from-brand/15 to-brand" />
          <span>mais</span>
        </div>
      </div>
    </div>
  )
}
