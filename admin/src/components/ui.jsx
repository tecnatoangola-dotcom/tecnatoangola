/* oxlint-disable react(only-export-components) */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AlertTriangle, CheckCircle2, Download, FileText, Inbox, Loader2, RefreshCw, X } from 'lucide-react'
import { exportarCsv, exportarPdf } from '../lib/exportar.js'

// ── Toasts: feedback imediato de sucesso / erro / carregamento ──
const ToastContext = createContext({ toast: () => {} })

export function ToastProvider({ children }) {
  const [itens, setItens] = useState([])
  const id = useRef(0)
  const remover = useCallback((alvo) => setItens((l) => l.filter((t) => t.id !== alvo)), [])
  const toast = useCallback((mensagem, tipo = 'ok') => {
    const novo = { id: ++id.current, mensagem, tipo }
    setItens((l) => [...l.slice(-3), novo])
    setTimeout(() => remover(novo.id), tipo === 'erro' ? 6000 : 3500)
  }, [remover])
  const valor = useMemo(() => ({ toast }), [toast])
  return (
    <ToastContext.Provider value={valor}>
      {children}
      <div className="pointer-events-none fixed right-4 bottom-24 z-[70] flex w-[min(92vw,380px)] flex-col gap-2 lg:bottom-6 lg:right-24" aria-live="polite">
        {itens.map((t) => (
          <div key={t.id} className={`toast-in pointer-events-auto flex items-start gap-3 border bg-surface px-4 py-3 text-sm shadow-xl ${t.tipo === 'erro' ? 'border-erro/50' : 'border-line'}`} role={t.tipo === 'erro' ? 'alert' : 'status'}>
            {t.tipo === 'erro' ? <AlertTriangle size={17} className="mt-0.5 shrink-0 text-erro" /> : <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-ok" />}
            <p className="min-w-0 flex-1 leading-snug">{t.mensagem}</p>
            <button type="button" onClick={() => remover(t.id)} aria-label="Fechar" className="text-ink/40 hover:text-ink"><X size={15} /></button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  return useContext(ToastContext).toast
}

// ── Botões ──
const VARIANTES = {
  primario: 'bg-night text-paper hover:bg-brand hover:text-night',
  secundario: 'border border-line bg-surface text-ink hover:border-ink',
  amarelo: 'bg-brand text-night hover:brightness-95',
  perigo: 'bg-erro text-white hover:opacity-90',
  fantasma: 'text-ink/65 hover:bg-ink/5 hover:text-ink',
}

export function Botao({ variante = 'secundario', aCarregar = false, Icone, children, className = '', tamanho = 'md', ...props }) {
  const alt = tamanho === 'sm' ? 'min-h-8 px-3 text-[10px]' : 'min-h-10 px-4 text-[10px]'
  return (
    <button
      type="button"
      {...props}
      disabled={props.disabled || aCarregar}
      className={`inline-flex shrink-0 items-center justify-center gap-2 font-mono font-medium tracking-[0.1em] uppercase transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${alt} ${VARIANTES[variante]} ${className}`}
    >
      {aCarregar ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : Icone ? <Icone size={14} strokeWidth={1.9} aria-hidden="true" /> : null}
      {children}
    </button>
  )
}

// ── Cabeçalho de página ──
export function CabecalhoPagina({ numero, etiqueta, titulo, descricao, children }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <p className="admin-label text-brand-deep">{numero} / {etiqueta}</p>
        <h1 className="mt-2 text-3xl font-bold tracking-[-0.05em] lg:text-4xl">{titulo}</h1>
        {descricao && <p className="mt-1.5 max-w-2xl text-sm text-ink/60">{descricao}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  )
}

// ── Estado vazio com ilustração e acção ──
export function EstadoVazio({ Icone = Inbox, titulo, texto, accao, onAccao, compacto = false }) {
  return (
    <div className={`flex flex-col items-center justify-center border border-dashed border-line bg-surface text-center ${compacto ? 'px-5 py-8' : 'px-6 py-14'}`}>
      <div className="relative">
        <span className="absolute -inset-3 bg-brand/15" aria-hidden="true" />
        <span className="relative flex h-14 w-14 items-center justify-center border border-line bg-paper text-ink/45">
          <Icone size={24} strokeWidth={1.6} aria-hidden="true" />
        </span>
      </div>
      <p className="mt-6 font-display text-lg font-bold tracking-[-0.02em]">{titulo}</p>
      {texto && <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-ink/55">{texto}</p>}
      {accao && onAccao && <Botao variante="primario" className="mt-5" onClick={onAccao}>{accao}</Botao>}
    </div>
  )
}

export function Carregando({ linhas = 4 }) {
  return (
    <div className="space-y-2" aria-busy="true" aria-label="A carregar">
      {Array.from({ length: linhas }, (_, i) => (
        <div key={i} className="h-14 animate-pulse border border-line bg-surface" style={{ animationDelay: `${i * 80}ms` }} />
      ))}
    </div>
  )
}

export function Erro({ mensagem, onTentar }) {
  if (!mensagem) return null
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border border-erro/40 bg-erro/10 px-4 py-3 text-sm" role="alert">
      <span className="flex items-center gap-2"><AlertTriangle size={16} className="text-erro" />{mensagem}</span>
      {onTentar && <Botao tamanho="sm" Icone={RefreshCw} onClick={onTentar}>Tentar de novo</Botao>}
    </div>
  )
}

export function AvisoMigracao({ activo }) {
  if (!activo) return null
  return (
    <div className="border border-brand/60 bg-brand/10 px-4 py-3 text-sm">
      <strong>Migração pendente.</strong> Corre <code className="bg-night/10 px-1">admin/scripts/migracao-2026-12-tecnocrata.sql</code> no Supabase para activar esta funcionalidade.
    </div>
  )
}

// ── Indicadores ──
export function Kpi({ rotulo, valor, dica, Icone, destaque = false, tom }) {
  return (
    <div className={`border px-3.5 py-3 transition-colors ${destaque ? 'border-night bg-night text-white' : tom === 'amarelo' ? 'border-brand bg-brand text-night' : 'border-line bg-surface hover:border-ink/30'}`}>
      <div className="flex items-start justify-between gap-2">
        <p className={`admin-label ${destaque ? 'text-white/55' : tom === 'amarelo' ? 'text-night/60' : 'text-ink/45'}`}>{rotulo}</p>
        {Icone && <Icone size={14} strokeWidth={1.8} aria-hidden="true" className={`mt-0.5 shrink-0 ${destaque ? 'text-white/40' : tom === 'amarelo' ? 'text-night/50' : 'text-ink/30'}`} />}
      </div>
      <p className="mt-1.5 font-display text-2xl leading-none font-bold tracking-[-0.04em]">{valor}</p>
      {dica && <p className={`mt-1.5 text-[11px] ${destaque ? 'text-white/50' : tom === 'amarelo' ? 'text-night/60' : 'text-ink/50'}`}>{dica}</p>}
    </div>
  )
}

export function SeloTecnocrata({ compacto = false }) {
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 bg-brand font-mono font-medium tracking-[0.06em] text-night uppercase ${compacto ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-1 text-[10px]'}`} title="Candidatura feita com a ajuda da Tecnocrata">
      <svg viewBox="0 0 24 24" className={compacto ? 'h-2.5 w-2.5' : 'h-3 w-3'} fill="currentColor" aria-hidden="true"><path d="M12 2l2.2 6.1L20 6l-3.4 5.3L22 14l-6.1.9L15 22l-3-5.6L9 22l-.9-7.1L2 14l5.4-2.7L4 6l5.8 2.1z" /></svg>
      {compacto ? 'Selo' : 'Selo Tecnocrata'}
    </span>
  )
}

// ── Exportar CSV / PDF (presente em todas as abas) ──
export function BotoesExportar({ nome, titulo, subtitulo, colunas, linhas, resumo }) {
  const toast = useToast()
  const [pdf, setPdf] = useState(false)
  const vazio = !linhas?.length
  return (
    <>
      <Botao Icone={Download} disabled={vazio} onClick={() => { exportarCsv({ nome, colunas, linhas }); toast(`CSV exportado (${linhas.length} registos).`) }}>CSV</Botao>
      <Botao
        Icone={FileText}
        disabled={vazio}
        aCarregar={pdf}
        onClick={async () => {
          setPdf(true)
          try {
            await exportarPdf({ nome, titulo, subtitulo, colunas, linhas, resumo })
            toast(`PDF exportado (${linhas.length} registos).`)
          } catch (e) {
            toast(`Não foi possível gerar o PDF: ${e.message}`, 'erro')
          } finally {
            setPdf(false)
          }
        }}
      >
        PDF
      </Botao>
    </>
  )
}

export function Campo({ rotulo, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      <span className="admin-label mb-1.5 block text-ink/50">{rotulo}</span>
      {children}
    </label>
  )
}

export const INPUT = 'min-h-10 w-full border border-line bg-surface px-3 text-sm text-ink placeholder:text-ink/35 focus:border-ink focus:outline-none'

export function Modal({ aberto, onFechar, titulo, etiqueta, children, largura = 'max-w-3xl', lateral = true }) {
  useEffect(() => {
    if (!aberto) return undefined
    const esc = (e) => e.key === 'Escape' && onFechar()
    document.addEventListener('keydown', esc)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = '' }
  }, [aberto, onFechar])
  if (!aberto) return null
  return createPortal(
    <div className={`fixed inset-0 z-50 flex bg-night/55 backdrop-blur-[2px] ${lateral ? 'justify-end' : 'items-start justify-center overflow-y-auto sm:p-6'}`} onClick={onFechar}>
      <aside className={`modal-in flex w-full flex-col bg-surface shadow-2xl ${largura} ${lateral ? 'h-full' : ''}`} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={titulo}>
        <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-7">
          <div className="min-w-0">
            {etiqueta && <p className="admin-label text-ink/45">{etiqueta}</p>}
            <h2 className="mt-1 truncate text-xl font-bold tracking-[-0.03em]">{titulo}</h2>
          </div>
          <button type="button" onClick={onFechar} aria-label="Fechar" className="flex h-10 w-10 shrink-0 items-center justify-center border border-line hover:bg-paper"><X size={18} /></button>
        </header>
        <div className="flex-1 overflow-y-auto">{children}</div>
      </aside>
    </div>,
    document.body,
  )
}

export function formatarData(iso, hora = false) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('pt-PT', { day: '2-digit', month: 'short', year: 'numeric', ...(hora ? { hour: '2-digit', minute: '2-digit' } : {}) })
}

export function tempoRelativo(iso) {
  if (!iso) return '—'
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return 'agora'
  if (s < 3600) return `há ${Math.floor(s / 60)} min`
  if (s < 86400) return `há ${Math.floor(s / 3600)} h`
  if (s < 86400 * 30) return `há ${Math.floor(s / 86400)} d`
  return formatarData(iso)
}
