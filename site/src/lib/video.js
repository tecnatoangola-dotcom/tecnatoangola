// Vídeo da candidatura no browser: metadados, compressão e gravação pela câmara.
// A compressão volta a codificar o vídeo com um bitrate calculado para caber
// no limite (corre em tempo real: um vídeo de 60 s demora cerca de 60 s).
import { VIDEO_MAX_MB, VIDEO_MAX_SEGUNDOS } from './regrasCandidatura.js'

const TIPOS = [
  'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
  'video/mp4',
]

export function tipoGravacao() {
  if (typeof MediaRecorder === 'undefined') return null
  return TIPOS.find((t) => MediaRecorder.isTypeSupported?.(t)) || ''
}

export function podeComprimir() {
  return tipoGravacao() !== null && typeof HTMLCanvasElement !== 'undefined' && 'captureStream' in HTMLCanvasElement.prototype
}

export function podeGravar() {
  return Boolean(navigator.mediaDevices?.getUserMedia) && tipoGravacao() !== null
}

export function tamanhoLegivel(bytes) {
  if (!Number.isFinite(bytes)) return '—'
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function lerMetadados(ficheiro) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(ficheiro)
    const video = document.createElement('video')
    video.preload = 'metadata'
    video.muted = true
    video.playsInline = true
    const limpar = () => URL.revokeObjectURL(url)
    video.onloadedmetadata = () => {
      // Alguns vídeos gravados (webm) só revelam a duração depois de um "seek".
      if (!Number.isFinite(video.duration)) {
        video.currentTime = 1e7
        video.ontimeupdate = () => {
          video.ontimeupdate = null
          limpar()
          resolve({ duracao: video.duration, largura: video.videoWidth, altura: video.videoHeight })
        }
        return
      }
      limpar()
      resolve({ duracao: video.duration, largura: video.videoWidth, altura: video.videoHeight })
    }
    video.onerror = () => {
      limpar()
      reject(new Error('Não foi possível ler este vídeo. Experimenta outro formato (MP4, MOV ou WebM).'))
    }
    video.src = url
  })
}

export function validarVideo({ tamanho, duracao }) {
  if (Number.isFinite(duracao) && duracao > VIDEO_MAX_SEGUNDOS + 0.5) {
    return `O vídeo tem ${Math.round(duracao)} s. O limite é ${VIDEO_MAX_SEGUNDOS} s — corta-o ou grava um novo.`
  }
  if (tamanho > VIDEO_MAX_MB * 1024 * 1024) {
    return `O vídeo tem ${tamanhoLegivel(tamanho)}. O limite é ${VIDEO_MAX_MB} MB.`
  }
  return null
}

// Volta a codificar o vídeo para caber em `alvoMB`. Reduz também a resolução
// para no máximo `maxLado` píxeis no lado maior.
export function comprimirVideo(ficheiro, { alvoMB = VIDEO_MAX_MB * 0.85, maxLado = 1280, onProgresso, sinal } = {}) {
  return new Promise((resolve, reject) => {
    const tipo = tipoGravacao()
    if (tipo === null || !podeComprimir()) {
      reject(new Error('Este navegador não consegue comprimir vídeos. Experimenta o Chrome ou envia um vídeo mais curto.'))
      return
    }
    const url = URL.createObjectURL(ficheiro)
    const video = document.createElement('video')
    video.src = url
    video.playsInline = true
    video.preload = 'auto'
    // Não é ouvido: o áudio vai só para a gravação (WebAudio), não para as colunas.
    video.muted = false
    video.volume = 1

    let gravador = null
    let ctxAudio = null
    let parar = false
    const pedacos = []

    const terminar = (erro, resultado) => {
      parar = true
      try { video.pause() } catch { /* ignorar */ }
      URL.revokeObjectURL(url)
      ctxAudio?.close().catch(() => {})
      if (erro) reject(erro)
      else resolve(resultado)
    }

    sinal?.addEventListener('abort', () => {
      try { if (gravador?.state === 'recording') gravador.stop() } catch { /* ignorar */ }
      terminar(new DOMException('Compressão cancelada.', 'AbortError'))
    })

    video.onerror = () => terminar(new Error('Não foi possível abrir o vídeo para comprimir.'))
    video.onloadedmetadata = async () => {
      try {
        const duracao = Number.isFinite(video.duration) ? video.duration : VIDEO_MAX_SEGUNDOS
        const escala = Math.min(1, maxLado / Math.max(video.videoWidth || maxLado, video.videoHeight || maxLado))
        const largura = Math.max(2, Math.round((video.videoWidth || 1280) * escala / 2) * 2)
        const altura = Math.max(2, Math.round((video.videoHeight || 720) * escala / 2) * 2)
        const canvas = document.createElement('canvas')
        canvas.width = largura
        canvas.height = altura
        const ctx = canvas.getContext('2d')
        const fluxo = canvas.captureStream(30)

        // Áudio: WebAudio → MediaStream (sem tocar nas colunas)
        try {
          const AC = window.AudioContext || window.webkitAudioContext
          ctxAudio = new AC()
          const origem = ctxAudio.createMediaElementSource(video)
          const destino = ctxAudio.createMediaStreamDestination()
          origem.connect(destino)
          for (const pista of destino.stream.getAudioTracks()) fluxo.addTrack(pista)
          await ctxAudio.resume().catch(() => {})
        } catch {
          /* sem áudio — continua só com imagem */
        }

        const bitsTotal = alvoMB * 8 * 1024 * 1024
        const bitsAudio = 96_000
        const bitsVideo = Math.max(250_000, Math.min(4_000_000, Math.floor(bitsTotal / Math.max(1, duracao) - bitsAudio)))
        gravador = new MediaRecorder(fluxo, { ...(tipo ? { mimeType: tipo } : {}), videoBitsPerSecond: bitsVideo, audioBitsPerSecond: bitsAudio })
        gravador.ondataavailable = (e) => e.data?.size && pedacos.push(e.data)
        gravador.onstop = () => {
          if (parar && !pedacos.length) return
          const mime = (gravador.mimeType || tipo || 'video/webm').split(';')[0]
          const ext = mime.includes('mp4') ? 'mp4' : 'webm'
          const nome = ficheiro.name.replace(/\.[^.]+$/, '') + `-comprimido.${ext}`
          const resultado = new File(pedacos, nome, { type: mime })
          terminar(null, resultado)
        }

        const desenhar = () => {
          if (parar || video.ended) return
          ctx.drawImage(video, 0, 0, largura, altura)
          onProgresso?.(Math.min(99, Math.round((video.currentTime / duracao) * 100)))
          if ('requestVideoFrameCallback' in video) video.requestVideoFrameCallback(desenhar)
          else requestAnimationFrame(desenhar)
        }
        video.onended = () => {
          onProgresso?.(100)
          if (gravador.state === 'recording') gravador.stop()
        }
        gravador.start(1000)
        await video.play()
        desenhar()
      } catch (e) {
        terminar(new Error(e?.name === 'NotAllowedError'
          ? 'O navegador bloqueou a reprodução. Toca no botão para comprimir de novo.'
          : 'A compressão falhou neste navegador.'))
      }
    }
  })
}
