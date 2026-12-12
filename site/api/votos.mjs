// Votação pública dos projectos TECNATO.
//
// GET  ?accao=lista                 → configuração + projectos publicados (sem contagens)
// GET  ?accao=projeto&slug=…        → um projecto publicado
// POST { accao: 'pedir_codigo', canal: 'email'|'whatsapp', destino }
// POST { accao: 'verificar', canal, destino, codigo }        → devolve um passe de eleitor
// POST { accao: 'votar', projeto_id }  + header X-Voto-Passe  → 1 voto/dia/projecto
//
// Regras: sem conta; a identidade confirma-se com um código de 6 dígitos enviado por
// email (Resend) ou WhatsApp (Meta Cloud API). Guardamos apenas hashes do contacto.
// O número de votos nunca sai daqui.
import crypto from 'node:crypto'
import { corpoDe, ipDe, limiteExcedido, prepararPedido, sb, tabelaEmFalta } from './_lib/servidor.mjs'

const SEGREDO = process.env.VOTO_SECRET || process.env.SUPABASE_SERVICE_KEY || 'dev'
const EM_DEV = !process.env.VERCEL
const PASSE_DIAS = 30
const CODIGO_MINUTOS = 10
const MAX_TENTATIVAS = 5
const CAMPOS_PUBLICOS = 'id, slug, nome, equipa, municipio, area, resumo, descricao, capa_url, prototipo_urls, membros, redes, video_url, destaque, publicado_em'

export const maxDuration = 20

const hmac = (texto) => crypto.createHmac('sha256', SEGREDO).update(String(texto)).digest('hex')

// Dia de votação na hora de Luanda (UTC+1, sem horário de verão).
function diaLuanda(data = new Date()) {
  return new Date(data.getTime() + 3600_000).toISOString().slice(0, 10)
}

function normalizarDestino(canal, destino) {
  const bruto = String(destino || '').trim()
  if (canal === 'email') {
    const email = bruto.toLowerCase()
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(email)) return null
    return email
  }
  if (canal === 'whatsapp') {
    let digitos = bruto.replace(/\D/g, '')
    if (digitos.startsWith('00')) digitos = digitos.slice(2)
    if (/^9\d{8}$/.test(digitos)) digitos = `244${digitos}` // número angolano sem indicativo
    if (digitos.length < 9 || digitos.length > 15) return null
    return digitos
  }
  return null
}

function mascarar(canal, destino) {
  if (canal === 'email') {
    const [nome, dominio] = destino.split('@')
    return `${nome.slice(0, 2)}${'•'.repeat(Math.max(1, nome.length - 2))}@${dominio}`
  }
  return `+${destino.slice(0, 3)} ••• ••• ${destino.slice(-3)}`
}

function criarPasse(eleitor, canal) {
  const corpo = Buffer.from(JSON.stringify({ e: eleitor, c: canal, exp: Date.now() + PASSE_DIAS * 86400_000 })).toString('base64url')
  return `${corpo}.${hmac(`passe:${corpo}`)}`
}

function lerPasse(req) {
  const passe = String(req.headers['x-voto-passe'] || '')
  const ponto = passe.lastIndexOf('.')
  if (ponto < 1 || passe.length > 600) return null
  const corpo = passe.slice(0, ponto)
  const assinatura = passe.slice(ponto + 1)
  const esperado = hmac(`passe:${corpo}`)
  if (assinatura.length !== esperado.length || !crypto.timingSafeEqual(Buffer.from(assinatura), Buffer.from(esperado))) return null
  try {
    const dados = JSON.parse(Buffer.from(corpo, 'base64url').toString())
    if (!dados.e || dados.exp < Date.now()) return null
    return dados
  } catch {
    return null
  }
}

function canaisDisponiveis() {
  return {
    email: Boolean(process.env.RESEND_API_KEY) || EM_DEV,
    whatsapp: Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID) || EM_DEV,
  }
}

async function enviarCodigo(canal, destino, codigo) {
  if (canal === 'email' && process.env.RESEND_API_KEY) {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.VOTO_EMAIL_FROM || 'TECNATO <votos@tecnatoangola.com>',
        to: [destino],
        subject: `${codigo} é o teu código de votação TECNATO`,
        text: `O teu código para votar no TECNATO é ${codigo}.\n\nÉ válido durante ${CODIGO_MINUTOS} minutos. Se não pediste este código, ignora esta mensagem.`,
        html: `<div style="font-family:Arial,sans-serif;max-width:460px;margin:auto;padding:24px;border:1px solid #c9cac2">
          <p style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#a86200;margin:0">TECNATO · Votação</p>
          <h1 style="font-size:22px;margin:12px 0 4px;color:#121313">O teu código de votação</h1>
          <p style="font-size:36px;font-weight:bold;letter-spacing:8px;margin:18px 0;color:#121313;background:#ffc400;padding:12px 16px;display:inline-block">${codigo}</p>
          <p style="font-size:14px;color:#444">Válido durante ${CODIGO_MINUTOS} minutos. Se não pediste este código, ignora esta mensagem.</p>
        </div>`,
      }),
    })
    if (!r.ok) throw new Error(`email ${r.status} ${(await r.text()).slice(0, 200)}`)
    return true
  }
  if (canal === 'whatsapp' && process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID) {
    const r = await fetch(`https://graph.facebook.com/v21.0/${process.env.WHATSAPP_PHONE_ID}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: destino,
        type: 'template',
        template: {
          name: process.env.WHATSAPP_TEMPLATE || 'codigo_votacao',
          language: { code: process.env.WHATSAPP_LANG || 'pt_PT' },
          components: [
            { type: 'body', parameters: [{ type: 'text', text: codigo }] },
            { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: codigo }] },
          ],
        },
      }),
    })
    if (!r.ok) throw new Error(`whatsapp ${r.status} ${(await r.text()).slice(0, 200)}`)
    return true
  }
  if (EM_DEV) {
    console.log(`[votos] (dev) código para ${canal} ${destino}: ${codigo}`)
    return true
  }
  return false
}

async function lerConfig() {
  const { data } = await sb.from('site_conteudo').select('valor').eq('chave', 'votacao').maybeSingle()
  const v = data?.valor || {}
  const encerrada = v.encerra_em ? new Date(v.encerra_em).getTime() < Date.now() : false
  // A votação só aparece no site quando o admin a liga explicitamente (aba Voto).
  const visivel = v.ativa === true
  return {
    visivel,
    botaoMenu: visivel && v.botao_menu !== false,
    aberta: visivel && v.votos_abertos !== false && !encerrada,
    encerrada,
    titulo: v.titulo || '',
    texto: v.texto || '',
    encerra_em: v.encerra_em || null,
  }
}

async function contarDesde(tabela, coluna, valor, desdeIso) {
  const { count } = await sb.from(tabela).select('id', { count: 'exact', head: true }).eq(coluna, valor).gte('criado_em', desdeIso)
  return count || 0
}

export default async function handler(req, res) {
  if (!prepararPedido(req, res)) return
  const ip = ipDe(req)

  try {
    if (req.method === 'GET') {
      if (limiteExcedido(`votos:get:${ip}`, 120)) return res.status(429).json({ error: 'Demasiados pedidos. Espera um pouco.' })
      const accao = String(req.query?.accao || 'lista')
      const config = await lerConfig()
      const passe = lerPasse(req)

      // Estado leve para o cabeçalho decidir se mostra o botão "Votar"
      if (accao === 'estado') {
        let publicados = 0
        if (config.visivel) {
          const { count } = await sb.from('votacao_projetos').select('id', { count: 'exact', head: true }).eq('estado', 'publicado')
          publicados = count || 0
        }
        res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=60')
        return res.status(200).json({ visivel: config.botaoMenu && publicados > 0, pagina: config.visivel, aberta: config.aberta, publicados })
      }

      // Enquanto o admin não liga a votação, o site não mostra nada.
      if (!config.visivel) {
        if (accao === 'projeto') return res.status(404).json({ error: 'A votação ainda não está aberta.', oculta: true })
        return res.status(200).json({ config, projetos: [], votadosHoje: [], canais: canaisDisponiveis(), oculta: true })
      }

      if (accao === 'projeto') {
        const slug = String(req.query?.slug || '').slice(0, 120)
        const { data, error } = await sb.from('votacao_projetos').select(CAMPOS_PUBLICOS).eq('slug', slug).eq('estado', 'publicado').maybeSingle()
        if (error) throw error
        if (!data) return res.status(404).json({ error: 'Projecto não encontrado.' })
        let votadoHoje = false
        if (passe) {
          const { count } = await sb.from('votacao_votos').select('id', { count: 'exact', head: true })
            .eq('projeto_id', data.id).eq('eleitor', passe.e).eq('dia', diaLuanda())
          votadoHoje = Boolean(count)
        }
        return res.status(200).json({ config, projeto: data, votadoHoje, canais: canaisDisponiveis() })
      }

      const { data, error } = await sb.from('votacao_projetos').select(CAMPOS_PUBLICOS).eq('estado', 'publicado')
        .order('destaque', { ascending: false }).order('ordem', { ascending: true }).order('publicado_em', { ascending: false })
      if (error) throw error
      let votadosHoje = []
      if (passe) {
        const { data: votos } = await sb.from('votacao_votos').select('projeto_id').eq('eleitor', passe.e).eq('dia', diaLuanda())
        votadosHoje = (votos || []).map((v) => v.projeto_id)
      }
      return res.status(200).json({ config, projetos: data || [], votadosHoje, canais: canaisDisponiveis() })
    }

    if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido.' })
    const corpo = corpoDe(req)
    if (!corpo) return res.status(400).json({ error: 'Pedido inválido.' })

    if (corpo.accao === 'pedir_codigo') {
      if (limiteExcedido(`votos:codigo:${ip}`, 6)) return res.status(429).json({ error: 'Demasiados pedidos de código. Espera um minuto.' })
      if (!(await lerConfig()).aberta) return res.status(403).json({ error: 'A votação está fechada de momento.' })
      const canal = corpo.canal === 'whatsapp' ? 'whatsapp' : 'email'
      if (!canaisDisponiveis()[canal]) {
        return res.status(503).json({ error: canal === 'email' ? 'A confirmação por email ainda não está disponível.' : 'A confirmação por WhatsApp ainda não está disponível.' })
      }
      const destino = normalizarDestino(canal, corpo.destino)
      if (!destino) return res.status(400).json({ error: canal === 'email' ? 'Escreve um email válido.' : 'Escreve um número de WhatsApp válido.' })

      const destinoHash = hmac(`${canal}:${destino}`)
      const umaHora = new Date(Date.now() - 3600_000).toISOString()
      const [porDestino, porIp] = await Promise.all([
        contarDesde('votacao_codigos', 'destino_hash', destinoHash, umaHora),
        ip ? contarDesde('votacao_codigos', 'ip', ip, umaHora) : 0,
      ])
      if (porDestino >= 5) return res.status(429).json({ error: 'Já pedimos vários códigos para este contacto. Tenta daqui a uma hora.' })
      if (porIp >= 15) return res.status(429).json({ error: 'Demasiados códigos pedidos a partir desta ligação. Tenta mais tarde.' })

      const codigo = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0')
      const { error } = await sb.from('votacao_codigos').insert({
        destino_hash: destinoHash,
        destino_mascara: mascarar(canal, destino),
        canal,
        codigo_hash: hmac(`codigo:${destinoHash}:${codigo}`),
        expira_em: new Date(Date.now() + CODIGO_MINUTOS * 60_000).toISOString(),
        ip,
      })
      if (error) throw error
      try {
        await enviarCodigo(canal, destino, codigo)
      } catch (e) {
        console.error('[votos] envio falhou:', e.message)
        return res.status(502).json({ error: 'Não conseguimos enviar o código agora. Tenta outra vez ou usa outro meio.' })
      }
      return res.status(200).json({ ok: true, enviadoPara: mascarar(canal, destino), minutos: CODIGO_MINUTOS, ...(EM_DEV ? { codigo_dev: codigo } : {}) })
    }

    if (corpo.accao === 'verificar') {
      if (limiteExcedido(`votos:verificar:${ip}`, 12)) return res.status(429).json({ error: 'Demasiadas tentativas. Espera um minuto.' })
      const canal = corpo.canal === 'whatsapp' ? 'whatsapp' : 'email'
      const destino = normalizarDestino(canal, corpo.destino)
      const codigo = String(corpo.codigo || '').replace(/\D/g, '')
      if (!destino || codigo.length !== 6) return res.status(400).json({ error: 'Código inválido.' })
      const destinoHash = hmac(`${canal}:${destino}`)

      const { data: pedido, error } = await sb.from('votacao_codigos').select('id, codigo_hash, expira_em, tentativas, usado')
        .eq('destino_hash', destinoHash).eq('usado', false).order('criado_em', { ascending: false }).limit(1).maybeSingle()
      if (error) throw error
      if (!pedido || new Date(pedido.expira_em).getTime() < Date.now()) {
        return res.status(400).json({ error: 'O código expirou. Pede um novo.' })
      }
      if (pedido.tentativas >= MAX_TENTATIVAS) return res.status(429).json({ error: 'Demasiadas tentativas erradas. Pede um novo código.' })

      const certo = hmac(`codigo:${destinoHash}:${codigo}`)
      if (certo !== pedido.codigo_hash) {
        await sb.from('votacao_codigos').update({ tentativas: pedido.tentativas + 1 }).eq('id', pedido.id)
        const restam = MAX_TENTATIVAS - pedido.tentativas - 1
        return res.status(400).json({ error: restam > 0 ? `Código errado. Restam ${restam} tentativas.` : 'Código errado. Pede um novo código.' })
      }
      await sb.from('votacao_codigos').update({ usado: true }).eq('id', pedido.id)
      return res.status(200).json({ ok: true, passe: criarPasse(hmac(`eleitor:${canal}:${destino}`), canal), validoDias: PASSE_DIAS, contacto: mascarar(canal, destino) })
    }

    if (corpo.accao === 'votar') {
      if (limiteExcedido(`votos:votar:${ip}`, 30)) return res.status(429).json({ error: 'Demasiados votos seguidos. Espera um minuto.' })
      const passe = lerPasse(req)
      if (!passe) return res.status(401).json({ error: 'Confirma o teu contacto para votar.', precisaConfirmar: true })
      const config = await lerConfig()
      if (!config.aberta) return res.status(403).json({ error: config.encerrada ? 'A votação já terminou.' : 'A votação está fechada de momento.' })

      const projetoId = String(corpo.projeto_id || '')
      if (!/^[0-9a-f-]{36}$/i.test(projetoId)) return res.status(400).json({ error: 'Projecto inválido.' })
      const { data: projeto } = await sb.from('votacao_projetos').select('id, nome').eq('id', projetoId).eq('estado', 'publicado').maybeSingle()
      if (!projeto) return res.status(404).json({ error: 'Este projecto já não está em votação.' })

      const dia = diaLuanda()
      if (ip) {
        const { count } = await sb.from('votacao_votos').select('id', { count: 'exact', head: true }).eq('ip', ip).eq('dia', dia)
        if ((count || 0) >= 80) return res.status(429).json({ error: 'Foram registados muitos votos a partir desta ligação hoje.' })
      }
      const { error } = await sb.from('votacao_votos').insert({ projeto_id: projetoId, eleitor: passe.e, dia, canal: passe.c, ip })
      if (error) {
        if (error.code === '23505') return res.status(409).json({ error: 'Já votaste neste projecto hoje. Volta amanhã!', jaVotou: true })
        throw error
      }
      return res.status(200).json({ ok: true, dia })
    }

    return res.status(400).json({ error: 'Acção desconhecida.' })
  } catch (e) {
    if (tabelaEmFalta(e)) return res.status(503).json({ error: 'A votação ainda não está activa.' })
    console.error('[votos]', e?.message || e)
    return res.status(500).json({ error: 'Erro interno. Tenta novamente.' })
  }
}
