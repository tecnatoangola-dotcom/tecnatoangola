import { useEffect, useRef, useState } from 'react'
import { uploadFile } from '../../lib/candidaturas.js'
import { VIDEO_MAX_MB, VIDEO_MAX_SEGUNDOS } from '../../lib/regrasCandidatura.js'
import {
  comprimirVideo, lerMetadados, podeComprimir, podeGravar, tamanhoLegivel, tipoGravacao, validarVideo,
} from '../../lib/video.js'
import { useIdioma } from '../../i18n/idioma.jsx'

const T = {
  pt: {
    titulo: 'Vídeo da candidatura',
    regra: `Até ${VIDEO_MAX_SEGUNDOS} s · até ${VIDEO_MAX_MB} MB · MP4, MOV ou WebM`,
    escolher: 'Escolher vídeo',
    gravar: 'Gravar pela câmara',
    aLer: 'A ler o vídeo…',
    aComprimir: (p) => `O vídeo passa de ${VIDEO_MAX_MB} MB — a comprimir automaticamente… ${p}%`,
    comprimidoDe: (a, b) => `Comprimido de ${a} para ${b}`,
    cancelar: 'Cancelar',
    enviar: 'Enviar este vídeo',
    trocar: 'Trocar',
    aEnviar: (p) => `A enviar… ${p}%`,
    enviado: 'Vídeo enviado ✓',
    iniciar: 'Começar a gravar',
    parar: 'Parar',
    virar: 'Trocar câmara',
    fecharCamara: 'Fechar câmara',
    restante: (s) => `${s} s restantes`,
    semCamara: 'Não foi possível abrir a câmara. Verifica as permissões do navegador.',
    falhou: 'O envio falhou.',
    tentarDeNovo: 'Tentar de novo',
    whatsappTitulo: 'O vídeo não está a passar?',
    whatsappTexto: 'Já tentaste várias vezes. Envia o vídeo pelo WhatsApp com a referência e nós juntamo-lo à tua candidatura.',
    whatsappBotao: 'Enviar pelo WhatsApp',
    previa: 'Pré-visualização do vídeo',
  },
  en: {
    titulo: 'Application video',
    regra: `Up to ${VIDEO_MAX_SEGUNDOS} s · up to ${VIDEO_MAX_MB} MB · MP4, MOV or WebM`,
    escolher: 'Choose video',
    gravar: 'Record with camera',
    aLer: 'Reading the video…',
    aComprimir: (p) => `The video is over ${VIDEO_MAX_MB} MB — compressing automatically… ${p}%`,
    comprimidoDe: (a, b) => `Compressed from ${a} to ${b}`,
    cancelar: 'Cancel',
    enviar: 'Upload this video',
    trocar: 'Change',
    aEnviar: (p) => `Uploading… ${p}%`,
    enviado: 'Video uploaded ✓',
    iniciar: 'Start recording',
    parar: 'Stop',
    virar: 'Switch camera',
    fecharCamara: 'Close camera',
    restante: (s) => `${s} s left`,
    semCamara: 'Could not open the camera. Check your browser permissions.',
    falhou: 'The upload failed.',
    tentarDeNovo: 'Try again',
    whatsappTitulo: 'Video not going through?',
    whatsappTexto: 'You have tried several times. Send the video on WhatsApp with your reference and we will attach it to your application.',
    whatsappBotao: 'Send on WhatsApp',
    previa: 'Video preview',
  },
}

function Barra({ valor }) {
  return (
    <div className="h-1.5 w-full bg-line" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={valor}>
      <div className="h-full bg-brand transition-[width] duration-300 text-night" style={{ width: `${Math.max(3, valor)}%` }} />
    </div>
  )
}

export default function VideoCaptura({ referencia, onEnviado, onFalha, enviado, whatsapp }) {
  const { lang } = useIdioma()
  const c = T[lang]
  const inputRef = useRef(null)
  const camaraRef = useRef(null)
  const fluxoRef = useRef(null)
  const gravadorRef = useRef(null)
  const cancelarRef = useRef(null)
  const [fase, setFase] = useState(enviado ? 'enviado' : 'vazio')
  const [ficheiro, setFicheiro] = useState(null)
  const [info, setInfo] = useState(null)
  const [urlPrevia, setUrlPrevia] = useState('')
  const [progresso, setProgresso] = useState(0)
  const [erro, setErro] = useState('')
  const [nota, setNota] = useState('')
  const [restante, setRestante] = useState(VIDEO_MAX_SEGUNDOS)
  const [frontal, setFrontal] = useState(true)
  const [sugerirWhatsapp, setSugerirWhatsapp] = useState(false)

  useEffect(() => () => {
    if (urlPrevia) URL.revokeObjectURL(urlPrevia)
  }, [urlPrevia])

  useEffect(() => () => fecharCamara(), [])

  function fecharCamara() {
    fluxoRef.current?.getTracks().forEach((t) => t.stop())
    fluxoRef.current = null
  }

  async function prepararFicheiro(original) {
    if (!original) return
    setErro('')
    setNota('')
    setFase('a_ler')
    try {
      let f = original
      let meta = await lerMetadados(f)
      const problemaDuracao = validarVideo({ tamanho: 0, duracao: meta.duracao })
      if (problemaDuracao) throw new Error(problemaDuracao)
      if (f.size > VIDEO_MAX_MB * 1024 * 1024) {
        if (!podeComprimir()) throw new Error(validarVideo({ tamanho: f.size, duracao: meta.duracao }))
        setFase('a_comprimir')
        setProgresso(0)
        const ctrl = new AbortController()
        cancelarRef.current = ctrl
        const comprimido = await comprimirVideo(f, { onProgresso: setProgresso, sinal: ctrl.signal })
        setNota(c.comprimidoDe(tamanhoLegivel(f.size), tamanhoLegivel(comprimido.size)))
        f = comprimido
        meta = { ...meta, duracao: meta.duracao }
        const ainda = validarVideo({ tamanho: f.size, duracao: meta.duracao })
        if (ainda) throw new Error(ainda)
      }
      if (urlPrevia) URL.revokeObjectURL(urlPrevia)
      setUrlPrevia(URL.createObjectURL(f))
      setFicheiro(f)
      setInfo(meta)
      setFase('previa')
    } catch (e) {
      if (e?.name === 'AbortError') {
        setFase('vazio')
        return
      }
      setErro(e.message)
      setFase('vazio')
    } finally {
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  async function abrirCamara(usarFrontal = frontal) {
    setErro('')
    fecharCamara()
    try {
      const fluxo = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: usarFrontal ? 'user' : 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: true,
      })
      fluxoRef.current = fluxo
      setFase('camara')
      setRestante(VIDEO_MAX_SEGUNDOS)
      requestAnimationFrame(() => {
        if (camaraRef.current) {
          camaraRef.current.srcObject = fluxo
          camaraRef.current.play().catch(() => {})
        }
      })
    } catch {
      setErro(c.semCamara)
      setFase('vazio')
    }
  }

  function comecarGravacao() {
    const fluxo = fluxoRef.current
    if (!fluxo) return
    const tipo = tipoGravacao()
    const pedacos = []
    const gravador = new MediaRecorder(fluxo, { ...(tipo ? { mimeType: tipo } : {}), videoBitsPerSecond: 2_500_000 })
    gravadorRef.current = gravador
    gravador.ondataavailable = (e) => e.data?.size && pedacos.push(e.data)
    gravador.onstop = () => {
      const mime = (gravador.mimeType || 'video/webm').split(';')[0]
      const f = new File(pedacos, `gravacao-${Date.now()}.${mime.includes('mp4') ? 'mp4' : 'webm'}`, { type: mime })
      fecharCamara()
      prepararFicheiro(f)
    }
    gravador.start(1000)
    setFase('a_gravar')
    const inicio = Date.now()
    const relogio = setInterval(() => {
      const falta = Math.max(0, VIDEO_MAX_SEGUNDOS - Math.floor((Date.now() - inicio) / 1000))
      setRestante(falta)
      if (falta <= 0 || gravador.state !== 'recording') {
        clearInterval(relogio)
        if (gravador.state === 'recording') gravador.stop()
      }
    }, 250)
  }

  async function enviar() {
    if (!ficheiro) return
    setErro('')
    setFase('a_enviar')
    setProgresso(0)
    try {
      const caminho = await uploadFile({ file: ficheiro, reference: referencia, onProgress: setProgresso })
      setFase('enviado')
      onEnviado?.({ caminho, ficheiro, duracao: info?.duracao })
    } catch (e) {
      setErro(`${c.falhou} ${e.message || ''}`.trim())
      setFase('previa')
      const r = await onFalha?.(e.message)
      if (r?.sugerir_whatsapp) setSugerirWhatsapp(true)
    }
  }

  const textoWhatsapp = encodeURIComponent(
    lang === 'en'
      ? `Hello TECNATO! I couldn't upload my application video. Reference: ${referencia}`
      : `Olá TECNATO! Não consegui enviar o vídeo da minha candidatura. Referência: ${referencia}`,
  )

  return (
    <div className="border border-line bg-surface">
      <div className="flex items-baseline justify-between gap-3 border-b border-line px-4 py-3">
        <p className="section-label text-ink/60">{c.titulo}</p>
        <p className="font-mono text-[10px] text-ink/45">{c.regra}</p>
      </div>

      <div className="space-y-3 p-4">
        <input ref={inputRef} type="file" accept="video/*" className="sr-only" onChange={(e) => prepararFicheiro(e.target.files?.[0])} />

        {fase === 'vazio' && (
          <div className="grid gap-2 sm:grid-cols-2">
            <button type="button" onClick={() => inputRef.current?.click()} className="flex min-h-12 items-center justify-center gap-2 border-2 border-dashed border-line px-4 py-3 text-sm font-semibold transition-colors hover:border-ink/50">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" /></svg>
              {c.escolher}
            </button>
            {podeGravar() && (
              <button type="button" onClick={() => abrirCamara()} className="flex min-h-12 items-center justify-center gap-2 border border-line px-4 py-3 text-sm font-semibold transition-colors hover:border-ink/50">
                <span className="h-2.5 w-2.5 bg-red-600" aria-hidden="true" />
                {c.gravar}
              </button>
            )}
          </div>
        )}

        {fase === 'a_ler' && <p className="text-sm text-ink/60" role="status">{c.aLer}</p>}

        {fase === 'a_comprimir' && (
          <div className="space-y-2" role="status">
            <p className="text-sm text-ink/70">{c.aComprimir(progresso)}</p>
            <Barra valor={progresso} />
            <button type="button" onClick={() => cancelarRef.current?.abort()} className="text-xs font-semibold underline underline-offset-2">{c.cancelar}</button>
          </div>
        )}

        {(fase === 'camara' || fase === 'a_gravar') && (
          <div className="space-y-2">
            <div className="relative bg-night">
              <video ref={camaraRef} muted playsInline className={`aspect-video w-full object-cover ${frontal ? '-scale-x-100' : ''}`} />
              {fase === 'a_gravar' && (
                <span className="absolute top-3 left-3 flex items-center gap-2 bg-red-600 px-2.5 py-1 font-mono text-[10px] tracking-[0.1em] text-white uppercase">
                  <span className="h-2 w-2 animate-pulse bg-surface" /> REC · {c.restante(restante)}
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {fase === 'camara' ? (
                <button type="button" onClick={comecarGravacao} className="min-h-11 flex-1 bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700">{c.iniciar}</button>
              ) : (
                <button type="button" onClick={() => gravadorRef.current?.stop()} className="min-h-11 flex-1 bg-ink px-4 text-sm font-semibold text-paper">{c.parar}</button>
              )}
              {fase === 'camara' && (
                <>
                  <button type="button" onClick={() => { const n = !frontal; setFrontal(n); abrirCamara(n) }} className="min-h-11 border border-line px-4 text-sm font-semibold">{c.virar}</button>
                  <button type="button" onClick={() => { fecharCamara(); setFase('vazio') }} className="min-h-11 border border-line px-4 text-sm font-semibold">{c.fecharCamara}</button>
                </>
              )}
            </div>
          </div>
        )}

        {(fase === 'previa' || fase === 'a_enviar') && ficheiro && (
          <div className="space-y-3">
            <video src={urlPrevia} controls playsInline aria-label={c.previa} className="aspect-video w-full bg-night object-contain" />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink/60">
              <span className="min-w-0 truncate">{ficheiro.name}</span>
              <span className="font-mono">{tamanhoLegivel(ficheiro.size)} · {Math.round(info?.duracao || 0)} s</span>
            </div>
            {nota && <p className="text-xs text-ok">{nota}</p>}
            {fase === 'a_enviar' ? (
              <div className="space-y-1.5" role="status">
                <Barra valor={progresso} />
                <p className="text-xs text-ink/60">{c.aEnviar(progresso)}</p>
              </div>
            ) : (
              <div className="flex gap-2">
                <button type="button" onClick={enviar} className="min-h-11 flex-1 bg-ink px-4 text-sm font-semibold text-paper transition-colors hover:bg-brand hover:text-night">
                  {erro ? c.tentarDeNovo : c.enviar}
                </button>
                <button type="button" onClick={() => { setFicheiro(null); setFase('vazio'); setErro('') }} className="min-h-11 border border-line px-4 text-sm font-semibold">{c.trocar}</button>
              </div>
            )}
          </div>
        )}

        {fase === 'enviado' && (
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-ok">{c.enviado}</p>
            <button type="button" onClick={() => { setFase('vazio'); setFicheiro(null); onEnviado?.(null) }} className="text-xs font-semibold underline underline-offset-2">{c.trocar}</button>
          </div>
        )}

        {erro && <p className="border-l-2 border-red-500 bg-red-500/10 px-3 py-2 text-xs text-ink" role="alert">{erro}</p>}

        {sugerirWhatsapp && whatsapp && (
          <div className="border border-[#25D366]/50 bg-[#25D366]/10 p-3">
            <p className="text-sm font-semibold">{c.whatsappTitulo}</p>
            <p className="mt-1 text-xs leading-relaxed text-ink/70">{c.whatsappTexto}</p>
            <a href={`${whatsapp}?text=${textoWhatsapp}`} target="_blank" rel="noreferrer" className="mt-2.5 inline-flex min-h-10 items-center bg-[#25D366] px-4 text-xs font-semibold text-white hover:bg-[#1ebe5b]">
              {c.whatsappBotao}
            </a>
          </div>
        )}
      </div>
    </div>
  )
}
