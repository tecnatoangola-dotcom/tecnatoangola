import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Camera, CheckCircle2, ExternalLink, Eye, EyeOff, Globe, ImagePlus, Link2, Plus, RefreshCw, Save, Search,
  Star, Trash2, Trophy, UserPlus, Users, Vote,
} from 'lucide-react'
import { api } from '../api.js'
import {
  BotoesExportar, Botao, CabecalhoPagina, Campo, Carregando, Erro, EstadoVazio, INPUT, Kpi, Modal, SeloTecnocrata,
  formatarData, tempoRelativo, useToast,
} from '../components/ui.jsx'

const SITE = 'https://tecnatoangola.com'
const ESTADOS = {
  rascunho: { label: 'Rascunho', style: 'bg-ink/10 text-ink' },
  publicado: { label: 'Publicado', style: 'bg-ok text-white' },
  oculto: { label: 'Oculto', style: 'bg-night text-white' },
}
const REDES = [
  ['instagram', 'Instagram', 'https://instagram.com/…'],
  ['facebook', 'Facebook', 'https://facebook.com/…'],
  ['linkedin', 'LinkedIn', 'https://linkedin.com/company/…'],
  ['tiktok', 'TikTok', 'https://tiktok.com/@…'],
  ['youtube', 'YouTube', 'https://youtube.com/@…'],
  ['x', 'X (Twitter)', 'https://x.com/…'],
  ['site', 'Website', 'https://…'],
]
const CAMPOS_EDITAVEIS = ['nome', 'slug', 'equipa', 'municipio', 'area', 'resumo', 'descricao', 'capa_url', 'video_url', 'prototipo_urls', 'membros', 'redes', 'destaque', 'ordem']

// ── Upload de imagens (reduz para 1800 px, JPEG) ──
function carregarImagem(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => { URL.revokeObjectURL(url); resolve(img) }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Não foi possível ler esta imagem.')) }
    img.src = url
  })
}

async function enviarImagem(file, projetoId, tipo) {
  if (!file.type.startsWith('image/')) throw new Error('Escolhe uma imagem (JPG, PNG ou WEBP).')
  const img = await carregarImagem(file)
  const lado = tipo === 'membro' ? 600 : 1800
  const escala = Math.min(1, lado / Math.max(img.width, img.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(img.width * escala)
  canvas.height = Math.round(img.height * escala)
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
  const dataUrl = canvas.toDataURL('image/jpeg', 0.85)
  const r = await api('/votacao/upload', {
    method: 'POST',
    body: JSON.stringify({ projetoId, tipo, contentType: 'image/jpeg', dataBase64: dataUrl.slice(dataUrl.indexOf(',') + 1) }),
  })
  return r.url
}

function BotaoUpload({ onFicheiro, children, className = '', aCarregar, Icone = ImagePlus, multiplo = false }) {
  const ref = useRef(null)
  return (
    <>
      <input
        ref={ref}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple={multiplo}
        className="hidden"
        onChange={(e) => { const f = [...(e.target.files || [])]; e.target.value = ''; if (f.length) onFicheiro(multiplo ? f : f[0]) }}
      />
      <Botao Icone={Icone} aCarregar={aCarregar} onClick={() => ref.current?.click()} className={className}>{children}</Botao>
    </>
  )
}

function Seccao({ numero, titulo, dica, children, accao }) {
  return (
    <section className="border-b border-line px-5 py-6 sm:px-7">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="admin-label text-brand-deep">{numero}</p>
          <h3 className="mt-1 text-lg font-bold tracking-[-0.02em]">{titulo}</h3>
          {dica && <p className="mt-0.5 text-xs text-ink/55">{dica}</p>}
        </div>
        {accao}
      </div>
      {children}
    </section>
  )
}

function Avatar({ url, nome, tamanho = 'h-12 w-12' }) {
  const iniciais = String(nome || '?').split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase()
  return (
    <span className={`redondo flex shrink-0 items-center justify-center overflow-hidden bg-night font-bold text-brand ${tamanho}`}>
      {url ? <img src={url} alt="" className="h-full w-full object-cover" /> : <span className="text-sm">{iniciais}</span>}
    </span>
  )
}

function GraficoVotos({ dias }) {
  if (!dias?.length) return <p className="text-xs text-ink/50">Ainda sem votos nos últimos 30 dias.</p>
  const max = Math.max(...dias.map((d) => d.total), 1)
  return (
    <div className="flex h-20 items-end gap-[3px]" role="img" aria-label="Votos por dia nos últimos 30 dias">
      {dias.map((d) => (
        <div key={d.dia} className="group relative flex-1">
          <div className="w-full bg-brand transition-colors group-hover:bg-night" style={{ height: `${Math.max(4, (d.total / max) * 80)}px` }} />
          <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap bg-night px-2 py-1 font-mono text-[10px] text-white group-hover:block">
            {d.dia.slice(5)} · {d.total}
          </span>
        </div>
      ))}
    </div>
  )
}

// ── Editor da montra de um projecto ──
function Editor({ projeto, onFechar, onGuardado }) {
  const toast = useToast()
  const [dados, setDados] = useState(() => Object.fromEntries(CAMPOS_EDITAVEIS.map((k) => [k, projeto[k] ?? (k === 'membros' || k === 'prototipo_urls' ? [] : k === 'redes' ? {} : '')])))
  const [aGuardar, setAGuardar] = useState(false)
  const [aMudarEstado, setAMudarEstado] = useState('')
  const [aEnviar, setAEnviar] = useState('')
  const [estatisticas, setEstatisticas] = useState(null)
  const original = useRef(JSON.stringify(dados))
  const alterado = JSON.stringify(dados) !== original.current

  useEffect(() => {
    api(`/votacao/${projeto.id}/votos`).then(setEstatisticas).catch(() => setEstatisticas({ dias: [], canais: {} }))
  }, [projeto.id])

  const set = (campo, valor) => setDados((d) => ({ ...d, [campo]: valor }))
  const setMembro = (i, campo, valor) => set('membros', dados.membros.map((m, j) => (j === i ? { ...m, [campo]: valor } : m)))

  async function carregar(tipo, file, destino) {
    setAEnviar(destino)
    try {
      const url = await enviarImagem(file, projeto.id, tipo)
      return url
    } catch (e) {
      toast(e.message, 'erro')
      return null
    } finally {
      setAEnviar('')
    }
  }

  async function guardar() {
    setAGuardar(true)
    try {
      const r = await api(`/votacao/${projeto.id}`, { method: 'PATCH', body: JSON.stringify(dados) })
      const novos = Object.fromEntries(CAMPOS_EDITAVEIS.map((k) => [k, r.projeto[k] ?? dados[k]]))
      setDados(novos)
      original.current = JSON.stringify(novos)
      onGuardado(r.projeto)
      toast('Alterações guardadas.')
      return true
    } catch (e) {
      toast(e.message, 'erro')
      return false
    } finally {
      setAGuardar(false)
    }
  }

  async function mudarEstado(estado) {
    if (alterado && !(await guardar())) return
    setAMudarEstado(estado)
    try {
      const r = await api(`/votacao/${projeto.id}/estado`, { method: 'POST', body: JSON.stringify({ estado }) })
      onGuardado(r.projeto)
      toast(estado === 'publicado' ? 'Projecto publicado na votação do site.' : estado === 'oculto' ? 'Projecto escondido do site.' : 'Projecto voltou a rascunho.')
    } catch (e) {
      toast(e.message, 'erro')
    } finally {
      setAMudarEstado('')
    }
  }

  const estado = ESTADOS[projeto.estado] || ESTADOS.rascunho
  const linkSite = `${SITE}/votar/${dados.slug || projeto.slug}`

  return (
    <div className="flex min-h-full flex-col">
      {/* Estado e publicação */}
      <div className="border-b border-line bg-paper px-5 py-5 sm:px-7">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`px-2 py-1 font-mono text-[10px] tracking-[0.08em] uppercase ${estado.style}`}>{estado.label}</span>
          {projeto.selo_tecnocrata && <SeloTecnocrata compacto />}
          {projeto.referencia && <span className="font-mono text-[11px] text-ink/50">{projeto.referencia}</span>}
          {projeto.candidatura_status && projeto.candidatura_status !== 'aprovada' && (
            <span className="bg-erro/15 px-2 py-1 font-mono text-[10px] tracking-[0.06em] text-erro uppercase">Candidatura já não está aprovada</span>
          )}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {projeto.estado !== 'publicado' && <Botao variante="amarelo" Icone={Globe} aCarregar={aMudarEstado === 'publicado'} onClick={() => mudarEstado('publicado')}>Publicar no site</Botao>}
          {projeto.estado === 'publicado' && <Botao Icone={EyeOff} aCarregar={aMudarEstado === 'oculto'} onClick={() => mudarEstado('oculto')}>Esconder do site</Botao>}
          {projeto.estado === 'oculto' && <Botao variante="fantasma" aCarregar={aMudarEstado === 'rascunho'} onClick={() => mudarEstado('rascunho')}>Voltar a rascunho</Botao>}
          {projeto.estado === 'publicado' && (
            <a href={linkSite} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center gap-2 border border-line bg-surface px-4 font-mono text-[10px] tracking-[0.1em] uppercase hover:border-ink">
              <ExternalLink size={14} /> Ver no site
            </a>
          )}
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-[repeat(3,minmax(0,1fr))_2fr]">
          <Kpi rotulo="Votos" valor={projeto.votos.total} dica="só o admin vê" Icone={Vote} destaque />
          <Kpi rotulo="Hoje" valor={projeto.votos.hoje} />
          <Kpi rotulo="Pessoas" valor={projeto.votos.eleitores} dica="contactos únicos" />
          <div className="border border-line bg-surface px-3.5 py-3">
            <p className="admin-label mb-2 text-ink/45">Últimos 30 dias</p>
            {estatisticas ? <GraficoVotos dias={estatisticas.dias} /> : <div className="h-20 animate-pulse bg-ink/5" />}
          </div>
        </div>
      </div>

      <Seccao numero="01" titulo="Identidade" dica="Como o projecto aparece no cartão da votação.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Nome do projecto *"><input className={INPUT} value={dados.nome} onChange={(e) => set('nome', e.target.value)} maxLength={120} /></Campo>
          <Campo rotulo="Equipa"><input className={INPUT} value={dados.equipa || ''} onChange={(e) => set('equipa', e.target.value)} maxLength={120} /></Campo>
          <Campo rotulo="Município"><input className={INPUT} value={dados.municipio || ''} onChange={(e) => set('municipio', e.target.value)} maxLength={80} /></Campo>
          <Campo rotulo="Área"><input className={INPUT} value={dados.area || ''} onChange={(e) => set('area', e.target.value)} maxLength={80} /></Campo>
          <Campo rotulo="Endereço no site" className="sm:col-span-2">
            <div className="flex items-stretch">
              <span className="flex items-center border border-r-0 border-line bg-paper px-3 font-mono text-[11px] text-ink/50">tecnatoangola.com/votar/</span>
              <input className={INPUT} value={dados.slug} onChange={(e) => set('slug', e.target.value)} maxLength={60} />
            </div>
          </Campo>
          <label className="flex items-center gap-3 border border-line bg-surface px-3 py-2.5 text-sm">
            <input type="checkbox" checked={Boolean(dados.destaque)} onChange={(e) => set('destaque', e.target.checked)} className="h-4 w-4 accent-[var(--color-brand)]" />
            <Star size={15} className="text-brand-deep" /> Destacar no topo da votação
          </label>
          <Campo rotulo="Ordem (menor aparece primeiro)"><input type="number" className={INPUT} value={dados.ordem} onChange={(e) => set('ordem', e.target.value)} /></Campo>
        </div>
      </Seccao>

      <Seccao numero="02" titulo="Foto de capa *" dica="A imagem principal do cartão. Usa uma foto horizontal e luminosa (ideal 1600×1000).">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] sm:items-end">
          <div className="relative aspect-[16/10] overflow-hidden border border-line bg-paper">
            {dados.capa_url ? <img src={dados.capa_url} alt="Capa" className="h-full w-full object-cover" /> : (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-ink/40"><Camera size={28} /><span className="text-xs">Sem capa</span></div>
            )}
          </div>
          <div className="space-y-2">
            <BotaoUpload aCarregar={aEnviar === 'capa'} onFicheiro={async (f) => { const u = await carregar('capa', f, 'capa'); if (u) set('capa_url', u) }}>
              {dados.capa_url ? 'Trocar capa' : 'Carregar capa'}
            </BotaoUpload>
            {dados.capa_url && <Botao variante="fantasma" Icone={Trash2} onClick={() => set('capa_url', '')}>Remover</Botao>}
          </div>
        </div>
      </Seccao>

      <Seccao numero="03" titulo="Apresentação" dica="Texto curto para o cartão e texto completo para a página do projecto.">
        <div className="space-y-4">
          <Campo rotulo={`Resumo * (${(dados.resumo || '').length}/220)`}>
            <textarea className={`${INPUT} min-h-20 py-2`} value={dados.resumo || ''} onChange={(e) => set('resumo', e.target.value)} maxLength={220} placeholder="Uma ou duas frases que fazem querer saber mais." />
          </Campo>
          <Campo rotulo="Descrição completa">
            <textarea className={`${INPUT} min-h-48 py-2 leading-relaxed`} value={dados.descricao || ''} onChange={(e) => set('descricao', e.target.value)} maxLength={6000} placeholder="O problema, a solução, o impacto e o que a equipa já conseguiu." />
          </Campo>
          <Campo rotulo="Vídeo (YouTube ou Vimeo, opcional)">
            <input className={INPUT} value={dados.video_url || ''} onChange={(e) => set('video_url', e.target.value)} placeholder="https://youtube.com/watch?v=…" />
          </Campo>
        </div>
      </Seccao>

      <Seccao
        numero="04"
        titulo="Fotos do protótipo"
        dica="Até 8 fotos do produto, protótipo ou trabalho no terreno."
        accao={dados.prototipo_urls.length < 8 && (
          <BotaoUpload
            multiplo
            aCarregar={aEnviar === 'prototipo'}
            onFicheiro={async (ficheiros) => {
              const urls = []
              for (const f of ficheiros.slice(0, 8 - dados.prototipo_urls.length)) {
                const u = await carregar('prototipo', f, 'prototipo')
                if (u) urls.push(u)
              }
              if (urls.length) setDados((d) => ({ ...d, prototipo_urls: [...d.prototipo_urls, ...urls].slice(0, 8) }))
            }}
          >
            Adicionar fotos
          </BotaoUpload>
        )}
      >
        {dados.prototipo_urls.length === 0 ? (
          <p className="border border-dashed border-line px-4 py-6 text-center text-sm text-ink/50">Ainda sem fotos do protótipo.</p>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {dados.prototipo_urls.map((url, i) => (
              <li key={url} className="group relative aspect-square overflow-hidden border border-line bg-paper">
                <img src={url} alt={`Protótipo ${i + 1}`} className="h-full w-full object-cover" />
                <button type="button" onClick={() => set('prototipo_urls', dados.prototipo_urls.filter((u) => u !== url))} aria-label="Remover foto" className="absolute top-1.5 right-1.5 flex h-8 w-8 items-center justify-center bg-night/80 text-white opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100">
                  <Trash2 size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Seccao>

      <Seccao
        numero="05"
        titulo="Equipa"
        dica="Nome, função e foto de cada membro (até 12)."
        accao={dados.membros.length < 12 && <Botao Icone={UserPlus} onClick={() => set('membros', [...dados.membros, { nome: '', papel: '', foto_url: '' }])}>Adicionar membro</Botao>}
      >
        {dados.membros.length === 0 ? (
          <p className="border border-dashed border-line px-4 py-6 text-center text-sm text-ink/50">Ainda sem membros. Adiciona as pessoas por trás do projecto.</p>
        ) : (
          <ul className="space-y-2">
            {dados.membros.map((m, i) => (
              <li key={i} className="flex flex-wrap items-center gap-3 border border-line bg-surface p-3">
                <Avatar url={m.foto_url} nome={m.nome} tamanho="h-14 w-14" />
                <BotaoUpload Icone={Camera} aCarregar={aEnviar === `membro-${i}`} onFicheiro={async (f) => { const u = await carregar('membro', f, `membro-${i}`); if (u) setMembro(i, 'foto_url', u) }}>
                  Foto
                </BotaoUpload>
                <input className={`${INPUT} min-w-36 flex-1`} placeholder="Nome *" value={m.nome} onChange={(e) => setMembro(i, 'nome', e.target.value)} maxLength={80} />
                <input className={`${INPUT} min-w-36 flex-1`} placeholder="Função (ex.: Fundadora, CTO)" value={m.papel || ''} onChange={(e) => setMembro(i, 'papel', e.target.value)} maxLength={80} />
                <button type="button" onClick={() => set('membros', dados.membros.filter((_, j) => j !== i))} aria-label={`Remover ${m.nome || 'membro'}`} className="flex h-10 w-10 items-center justify-center border border-line text-ink/50 hover:border-erro hover:text-erro">
                  <Trash2 size={15} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Seccao>

      <Seccao numero="06" titulo="Redes sociais" dica="Endereços completos. Só aparecem no site as que preencheres.">
        <div className="grid gap-3 sm:grid-cols-2">
          {REDES.map(([chave, rotulo, exemplo]) => (
            <Campo key={chave} rotulo={rotulo}>
              <input className={INPUT} value={dados.redes?.[chave] || ''} onChange={(e) => set('redes', { ...dados.redes, [chave]: e.target.value })} placeholder={exemplo} />
            </Campo>
          ))}
        </div>
      </Seccao>

      <div className="sticky bottom-0 mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface/95 px-5 py-3 backdrop-blur sm:px-7">
        <p className="text-xs text-ink/55">
          {alterado ? 'Tens alterações por guardar.' : projeto.actualizado_por ? `Guardado ${tempoRelativo(projeto.actualizado_em)} por ${projeto.actualizado_por}` : 'Sem alterações.'}
        </p>
        <div className="flex gap-2">
          <Botao variante="fantasma" onClick={onFechar}>Fechar</Botao>
          <Botao variante="primario" Icone={Save} aCarregar={aGuardar} disabled={!alterado} onClick={guardar}>Guardar alterações</Botao>
        </div>
      </div>
    </div>
  )
}

// ── Configuração da votação no site: o que aparece e se aceita votos ──
function LinhaInterruptor({ titulo, texto, ligado, onAlternar, desactivado = false }) {
  return (
    <li className={`flex items-center justify-between gap-4 px-5 py-4 ${desactivado ? 'opacity-45' : ''}`}>
      <div className="min-w-0">
        <p className="text-sm font-semibold">{titulo}</p>
        <p className="mt-0.5 text-xs text-ink/60">{texto}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={ligado}
        aria-label={titulo}
        disabled={desactivado}
        onClick={onAlternar}
        className={`relative h-8 w-14 shrink-0 border transition-colors ${ligado ? 'border-ok bg-ok' : 'border-line bg-paper'}`}
      >
        <span className={`absolute top-1 h-5.5 w-5.5 transition-all ${ligado ? 'left-7 bg-white' : 'left-1 bg-ink/40'}`} />
      </button>
    </li>
  )
}

function Configuracao({ config, publicados, onGuardada }) {
  const toast = useToast()
  const paraInput = (iso) => (iso ? new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '')
  const [dados, setDados] = useState({
    ativa: config.ativa === true,
    botao_menu: config.botao_menu !== false,
    votos_abertos: config.votos_abertos !== false,
    titulo: config.titulo || '',
    texto: config.texto || '',
    encerra_em: paraInput(config.encerra_em),
  })
  const [aGuardar, setAGuardar] = useState(false)
  const set = (k, v) => setDados((d) => ({ ...d, [k]: v }))
  async function guardar() {
    setAGuardar(true)
    try {
      const r = await api('/votacao/config', { method: 'PUT', body: JSON.stringify({ ...dados, encerra_em: dados.encerra_em ? new Date(dados.encerra_em).toISOString() : null }) })
      onGuardada(r.config)
      toast('Configuração da votação guardada — o site actualiza em menos de 2 minutos.')
    } catch (e) {
      toast(e.message, 'erro')
    } finally {
      setAGuardar(false)
    }
  }
  const botaoVisivel = dados.ativa && dados.botao_menu && publicados > 0
  return (
    <section className="border border-line bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <p className="admin-label text-ink/45">Votação no site</p>
          <p className="mt-1 text-sm text-ink/65">Controla o que os visitantes vêem. Nada aparece no site sem tu ligares aqui e guardares.</p>
        </div>
        <span className={`inline-flex items-center gap-2 px-3 py-1.5 font-mono text-[10px] tracking-[0.1em] uppercase ${botaoVisivel ? 'bg-ok text-white' : 'bg-ink/10 text-ink/60'}`}>
          <span className={`h-1.5 w-1.5 ${botaoVisivel ? 'animate-pulse bg-white' : 'bg-ink/40'}`} />
          {botaoVisivel ? 'Botão Votar visível' : 'Botão Votar escondido'}
        </span>
      </div>
      <ul className="divide-y divide-line">
        <LinhaInterruptor
          titulo="Mostrar a votação no site"
          texto="Liga a página /votar e as páginas dos projectos. Desligado: nada da votação aparece no site."
          ligado={dados.ativa}
          onAlternar={() => set('ativa', !dados.ativa)}
        />
        <LinhaInterruptor
          titulo="Botão «Votar» no menu do site"
          texto={publicados > 0 ? 'Mostra o botão amarelo Votar no cabeçalho (computador e telemóvel). Desliga para esconder o botão e manter só o acesso por link.' : 'Aparece quando houver pelo menos um projecto publicado.'}
          ligado={dados.botao_menu}
          desactivado={!dados.ativa}
          onAlternar={() => set('botao_menu', !dados.botao_menu)}
        />
        <LinhaInterruptor
          titulo="Aceitar votos"
          texto="Desliga para mostrar os projectos sem deixar votar (ex.: votação em pausa ou terminada)."
          ligado={dados.votos_abertos}
          desactivado={!dados.ativa}
          onAlternar={() => set('votos_abertos', !dados.votos_abertos)}
        />
      </ul>
      <div className="grid gap-3 border-t border-line px-5 py-4 lg:grid-cols-[1fr_1.6fr_auto] lg:items-end">
        <Campo rotulo="Título (opcional)"><input className={INPUT} value={dados.titulo} onChange={(e) => set('titulo', e.target.value)} maxLength={120} placeholder="Vota nos projectos que vão mudar Angola." /></Campo>
        <Campo rotulo="Texto (opcional)"><input className={INPUT} value={dados.texto} onChange={(e) => set('texto', e.target.value)} maxLength={600} placeholder="Podes votar uma vez por dia em cada projecto." /></Campo>
        <Campo rotulo="Encerra em (opcional)"><input type="datetime-local" className={INPUT} value={dados.encerra_em} onChange={(e) => set('encerra_em', e.target.value)} /></Campo>
      </div>
      <div className="flex justify-end border-t border-line bg-paper px-5 py-3"><Botao variante="primario" Icone={Save} aCarregar={aGuardar} onClick={guardar}>Guardar configuração</Botao></div>
    </section>
  )
}

export default function Voto() {
  const toast = useToast()
  const [dados, setDados] = useState(null)
  const [erro, setErro] = useState('')
  const [filtro, setFiltro] = useState('todos')
  const [busca, setBusca] = useState('')
  const [abertoId, setAbertoId] = useState(null)
  const [aMudar, setAMudar] = useState('')

  const carregar = useCallback(async () => {
    setErro('')
    try {
      const r = await api('/votacao')
      setDados(r)
      if (r.criados) toast(`${r.criados} projecto(s) aprovado(s) chegaram à aba Voto como rascunho.`)
    } catch (e) {
      setErro(e.message)
    }
  }, [toast])

  useEffect(() => { carregar() }, [carregar])

  const projetos = useMemo(() => dados?.projetos || [], [dados])
  const visiveis = useMemo(() => {
    const q = busca.trim().toLowerCase()
    return projetos.filter((p) => (filtro === 'todos' || p.estado === filtro)
      && (!q || [p.nome, p.equipa, p.municipio, p.area, p.referencia].some((v) => String(v || '').toLowerCase().includes(q))))
  }, [projetos, filtro, busca])
  const aberto = projetos.find((p) => p.id === abertoId)
  const totais = useMemo(() => ({
    publicados: projetos.filter((p) => p.estado === 'publicado').length,
    rascunhos: projetos.filter((p) => p.estado === 'rascunho').length,
    hoje: projetos.reduce((s, p) => s + (p.votos?.hoje || 0), 0),
    total: projetos.reduce((s, p) => s + (p.votos?.total || 0), 0),
  }), [projetos])
  const ranking = useMemo(() => [...projetos].filter((p) => p.estado === 'publicado').sort((a, b) => b.votos.total - a.votos.total).slice(0, 5), [projetos])

  const actualizarProjeto = (novo) => setDados((d) => ({ ...d, projetos: d.projetos.map((p) => (p.id === novo.id ? { ...p, ...novo } : p)) }))

  async function mudarEstadoRapido(p, estado) {
    setAMudar(p.id)
    try {
      const r = await api(`/votacao/${p.id}/estado`, { method: 'POST', body: JSON.stringify({ estado }) })
      actualizarProjeto(r.projeto)
      toast(estado === 'publicado' ? `${p.nome} publicado.` : `${p.nome} escondido do site.`)
    } catch (e) {
      toast(e.message, 'erro')
    } finally {
      setAMudar('')
    }
  }

  return (
    <div className="space-y-6">
      <CabecalhoPagina numero="02.1" etiqueta="votação" titulo="Voto" descricao="Projectos aprovados chegam aqui como rascunho. Melhora a montra e publica para aparecerem na votação do site.">
        <a href={`${SITE}/votar`} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center gap-2 border border-line bg-surface px-4 font-mono text-[10px] tracking-[0.1em] uppercase hover:border-ink">
          <ExternalLink size={14} /> Ver votação
        </a>
        <Botao Icone={RefreshCw} onClick={carregar}>Actualizar</Botao>
        <BotoesExportar
          nome="votacao"
          titulo="Votação TECNATO"
          subtitulo={`${totais.publicados} publicados · ${totais.total} votos`}
          colunas={[
            { chave: 'nome', titulo: 'Projecto' }, { chave: 'equipa', titulo: 'Equipa' }, { chave: 'municipio', titulo: 'Município' },
            { chave: 'area', titulo: 'Área' }, { chave: 'estado', titulo: 'Estado' }, { chave: 'total', titulo: 'Votos' },
            { chave: 'hoje', titulo: 'Hoje' }, { chave: 'eleitores', titulo: 'Pessoas' }, { chave: 'referencia', titulo: 'Referência' },
          ]}
          linhas={visiveis.map((p) => ({ ...p, estado: ESTADOS[p.estado]?.label, total: p.votos.total, hoje: p.votos.hoje, eleitores: p.votos.eleitores }))}
        />
      </CabecalhoPagina>

      <Erro mensagem={erro} onTentar={carregar} />
      {dados?.migracaoPendente && (
        <div className="border border-brand/60 bg-brand/10 px-4 py-3 text-sm">
          <strong>Migração pendente.</strong> Corre <code className="bg-night/10 px-1">admin/scripts/migracao-2026-12-votacao.sql</code> no Supabase para activar a votação.
        </div>
      )}

      {!dados && !erro && <Carregando linhas={5} />}

      {dados && !dados.migracaoPendente && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi rotulo="Publicados" valor={totais.publicados} dica="visíveis em /votar" Icone={Globe} destaque />
            <Kpi rotulo="Rascunhos" valor={totais.rascunhos} dica="à espera de edição" Icone={Eye} tom={totais.rascunhos ? 'amarelo' : undefined} />
            <Kpi rotulo="Votos hoje" valor={totais.hoje} dica="hora de Luanda" Icone={Vote} />
            <Kpi rotulo="Votos no total" valor={totais.total} dica="nunca mostrado no site" Icone={Trophy} />
          </div>

          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
            <Configuracao key={dados.config?.actualizado_em || 'config'} config={dados.config || {}} publicados={totais.publicados} onGuardada={(config) => setDados((d) => ({ ...d, config }))} />
            <section className="border border-line bg-surface p-5">
              <p className="admin-label text-ink/45">Mais votados</p>
              {ranking.length === 0 ? <p className="mt-3 text-sm text-ink/50">Ainda sem projectos publicados.</p> : (
                <ol className="mt-3 space-y-2">
                  {ranking.map((p, i) => (
                    <li key={p.id}>
                      <button type="button" onClick={() => setAbertoId(p.id)} className="flex w-full items-center gap-3 text-left hover:text-brand-deep">
                        <span className={`flex h-7 w-7 shrink-0 items-center justify-center font-mono text-xs font-bold ${i === 0 ? 'bg-brand text-night' : 'bg-ink/10'}`}>{i + 1}</span>
                        <span className="min-w-0 flex-1 truncate text-sm font-semibold">{p.nome}</span>
                        <span className="font-mono text-xs text-ink/60">{p.votos.total}</span>
                      </button>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1" role="tablist" aria-label="Filtrar por estado">
              {[['todos', 'Todos', projetos.length], ['rascunho', 'Rascunhos', totais.rascunhos], ['publicado', 'Publicados', totais.publicados], ['oculto', 'Ocultos', projetos.filter((p) => p.estado === 'oculto').length]].map(([id, label, n]) => (
                <button key={id} type="button" role="tab" aria-selected={filtro === id} onClick={() => setFiltro(id)} className={`min-h-9 px-3 font-mono text-[10px] tracking-[0.1em] uppercase ${filtro === id ? 'bg-night text-paper' : 'border border-line bg-surface text-ink/65 hover:border-ink'}`}>
                  {label} <span className="opacity-60">{n}</span>
                </button>
              ))}
            </div>
            <label className="relative w-full max-w-xs">
              <Search size={15} className="absolute top-1/2 left-3 -translate-y-1/2 text-ink/40" />
              <input className={`${INPUT} pl-9`} placeholder="Procurar projecto, equipa…" value={busca} onChange={(e) => setBusca(e.target.value)} />
            </label>
          </div>

          {projetos.length === 0 ? (
            <EstadoVazio Icone={Vote} titulo="Ainda não há projectos aprovados" texto="Quando aprovares uma candidatura, ela aparece aqui automaticamente como rascunho para preparares a montra." />
          ) : visiveis.length === 0 ? (
            <EstadoVazio Icone={Search} titulo="Nada encontrado" texto="Muda o filtro ou a pesquisa." compacto />
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
              {visiveis.map((p) => {
                const est = ESTADOS[p.estado] || ESTADOS.rascunho
                const completo = Boolean(p.capa_url && p.resumo)
                return (
                  <li key={p.id} className="group flex flex-col border border-line bg-surface transition-colors hover:border-ink/40">
                    <button type="button" onClick={() => setAbertoId(p.id)} className="relative block aspect-[16/10] overflow-hidden bg-paper text-left">
                      {p.capa_url ? <img src={p.capa_url} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" /> : (
                        <span className="flex h-full flex-col items-center justify-center gap-2 text-ink/35"><Camera size={26} /><span className="text-xs">Falta a foto de capa</span></span>
                      )}
                      <span className={`absolute top-3 left-3 px-2 py-1 font-mono text-[10px] tracking-[0.08em] uppercase ${est.style}`}>{est.label}</span>
                      {p.destaque && <span className="absolute top-3 right-3 flex h-7 w-7 items-center justify-center bg-brand text-night" title="Em destaque"><Star size={14} /></span>}
                    </button>
                    <div className="flex flex-1 flex-col p-4">
                      <div className="flex items-start justify-between gap-2">
                        <p className="min-w-0 truncate font-display text-lg font-bold tracking-[-0.02em]">{p.nome}</p>
                        {p.selo_tecnocrata && <SeloTecnocrata compacto />}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-ink/55">{[p.equipa, p.municipio, p.area].filter(Boolean).join(' · ') || '—'}</p>
                      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-ink/60">
                        <span className="inline-flex items-center gap-1"><Vote size={13} /> {p.votos.total} votos</span>
                        <span>{p.votos.hoje} hoje</span>
                        <span className="inline-flex items-center gap-1"><Users size={13} /> {p.membros?.length || 0}</span>
                        <span className="inline-flex items-center gap-1"><ImagePlus size={13} /> {p.prototipo_urls?.length || 0}</span>
                      </div>
                      {!completo && <p className="mt-3 bg-brand/15 px-2 py-1.5 text-[11px] text-ink/75">Para publicar falta {[!p.capa_url && 'foto de capa', !p.resumo && 'resumo'].filter(Boolean).join(' e ')}.</p>}
                      <div className="mt-auto flex flex-wrap gap-2 pt-4">
                        <Botao variante="primario" tamanho="sm" onClick={() => setAbertoId(p.id)}>Editar montra</Botao>
                        {p.estado === 'publicado' ? (
                          <Botao tamanho="sm" Icone={EyeOff} aCarregar={aMudar === p.id} onClick={() => mudarEstadoRapido(p, 'oculto')}>Esconder</Botao>
                        ) : (
                          <Botao variante="amarelo" tamanho="sm" Icone={CheckCircle2} disabled={!completo} aCarregar={aMudar === p.id} onClick={() => mudarEstadoRapido(p, 'publicado')}>Publicar</Botao>
                        )}
                        {p.estado === 'publicado' && (
                          <a href={`${SITE}/votar/${p.slug}`} target="_blank" rel="noreferrer" aria-label={`Ver ${p.nome} no site`} className="inline-flex min-h-8 items-center gap-1 px-2 font-mono text-[10px] tracking-[0.1em] text-ink/60 uppercase hover:text-ink">
                            <Link2 size={13} /> Site
                          </a>
                        )}
                      </div>
                      <p className="mt-3 text-[10px] text-ink/40">{p.publicado_em ? `Publicado ${formatarData(p.publicado_em)}` : `Criado ${formatarData(p.criado_em)}`}</p>
                    </div>
                  </li>
                )
              })}
              <li className="hidden sm:block">
                <div className="flex h-full min-h-48 flex-col items-center justify-center gap-2 border border-dashed border-line p-6 text-center text-xs text-ink/45">
                  <Plus size={18} />
                  Novos projectos entram aqui quando aprovares candidaturas.
                </div>
              </li>
            </ul>
          )}
        </>
      )}

      <Modal aberto={Boolean(aberto)} onFechar={() => setAbertoId(null)} titulo={aberto?.nome || ''} etiqueta="Montra da votação" largura="max-w-4xl">
        {aberto && <Editor key={aberto.id} projeto={aberto} onFechar={() => setAbertoId(null)} onGuardado={actualizarProjeto} />}
      </Modal>
    </div>
  )
}
