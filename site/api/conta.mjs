// /api/conta — área do utilizador com sessão: perfil, histórico das candidaturas,
// mensagens directas com a equipa, notificações internas e perfil público.
//
// GET  /api/conta?accao=resumo            → perfil + candidaturas (com histórico) + contadores
// GET  /api/conta?accao=contadores        → mensagens/notificações por ler (para o cabeçalho)
// GET  /api/conta?accao=mensagens         → conversa com a equipa (marca como lidas)
// GET  /api/conta?accao=notificacoes      → últimas notificações
// GET  /api/conta?accao=publico&id=<uuid> → perfil público (sem sessão)
// POST { accao: 'perfil', ...campos }     → actualiza o perfil
// POST { accao: 'mensagem', conteudo, referencia? }
// POST { accao: 'notificacoes_lidas', ids? }
// POST { accao: 'candidatura_registada', referencia } → histórico + aviso ao admin após o formulário
import {
  auditar, corpoDe, historico, ipDe, limiteExcedido, nomeDe,
  notificar, prepararPedido, sb, tabelaEmFalta, utilizadorDe,
} from './_lib/servidor.mjs'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const CAMPOS_PUBLICOS = ['nome', 'municipio', 'bio', 'foto', 'projectos_aprovados', 'whatsapp']

function seguro(promessa, porOmissao = []) {
  return promessa.then((r) => (r.error ? porOmissao : r.data ?? porOmissao)).catch(() => porOmissao)
}

async function contadores(userId) {
  const contar = (q) => q.then((r) => (r.error ? 0 : r.count || 0)).catch(() => 0)
  const [mensagens, notificacoes] = await Promise.all([
    contar(sb.from('mensagens').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('autor_tipo', 'admin').eq('lida_utilizador', false)),
    contar(sb.from('notificacoes').select('id', { count: 'exact', head: true }).eq('destino', 'utilizador').eq('user_id', userId).eq('lida', false)),
  ])
  return { mensagens, notificacoes }
}

async function fotoAssinada(caminho) {
  if (!caminho) return null
  const { data } = await sb.storage.from('perfis').createSignedUrl(caminho, 3600)
  return data?.signedUrl || null
}

export default async function handler(req, res) {
  if (!prepararPedido(req, res)) return
  const corpo = req.method === 'POST' ? corpoDe(req) : {}
  if (corpo === null) return res.status(400).json({ error: 'JSON inválido.' })
  const accao = String((req.method === 'GET' ? req.query?.accao : corpo.accao) || '')
  const ip = ipDe(req)

  try {
    // ── Perfil público: não precisa de sessão ──
    if (req.method === 'GET' && accao === 'publico') {
      const id = String(req.query?.id || '')
      if (!UUID.test(id)) return res.status(400).json({ error: 'Perfil inválido.' })
      if (limiteExcedido(`pub:${ip}`, 60)) return res.status(429).json({ error: 'Demasiados pedidos.' })
      const { data: perfil } = await sb.from('perfis').select('*').eq('user_id', id).maybeSingle()
      if (!perfil?.perfil_publico) return res.status(404).json({ error: 'Este perfil não é público.' })
      const campos = new Set(perfil.campos_publicos || [])
      const publico = { id, nome: perfil.nome || 'Participante TECNATO' }
      if (campos.has('municipio')) publico.municipio = perfil.municipio || null
      if (campos.has('bio')) publico.bio = perfil.bio || null
      if (campos.has('whatsapp')) publico.whatsapp = perfil.whatsapp || null
      if (campos.has('foto')) publico.foto_url = await fotoAssinada(perfil.foto_path)
      if (campos.has('projectos_aprovados')) {
        publico.projectos = await seguro(
          sb.from('candidaturas').select('projecto, area, municipio, selo_tecnocrata, avaliado_em')
            .eq('user_id', id).eq('status', 'aprovada').order('avaliado_em', { ascending: false }).limit(12),
        )
      }
      return res.status(200).json({ perfil: publico })
    }

    // ── Depois do formulário clássico: regista a criação (sem sessão obrigatória) ──
    if (req.method === 'POST' && accao === 'candidatura_registada') {
      if (limiteExcedido(`reg:${ip}`, 10)) return res.status(429).json({ error: 'Demasiados pedidos.' })
      const referencia = String(corpo.referencia || '')
      if (!/^TEC-[A-Z0-9]{6}$/.test(referencia)) return res.status(400).json({ error: 'Referência inválida.' })
      const { data: cand } = await sb.from('candidaturas').select('referencia, user_id, projecto, equipa, municipio, selo_tecnocrata, created_at').eq('referencia', referencia).maybeSingle()
      if (!cand) return res.status(404).json({ error: 'Candidatura não encontrada.' })
      // Só regista candidaturas acabadas de criar e ainda sem histórico.
      if (Date.now() - new Date(cand.created_at).getTime() > 15 * 60_000) return res.status(200).json({ ok: true })
      const { count } = await sb.from('candidatura_historico').select('id', { count: 'exact', head: true }).eq('referencia', referencia)
      if (count) return res.status(200).json({ ok: true })
      await Promise.all([
        historico({ referencia, evento: 'criada', autor_tipo: 'utilizador', autor: cand.user_id || 'sem conta', detalhes: { origem: 'formulario' } }),
        auditar({ actor_tipo: 'utilizador', actor: cand.user_id || 'sem conta', accao: 'candidatura.criar', alvo_tipo: 'candidatura', alvo_id: referencia, detalhes: { origem: 'formulario' }, ip }),
        notificar({ destino: 'admin', tipo: 'candidatura', titulo: 'Nova candidatura recebida', corpo: `${cand.projecto} · ${cand.equipa} · ${cand.municipio} (${referencia})`, link: '/candidaturas' }),
        cand.user_id ? notificar({ destino: 'utilizador', user_id: cand.user_id, tipo: 'candidatura', titulo: 'Candidatura recebida', corpo: `Recebemos ${cand.projecto} (${referencia}). Vais ser avisado aqui quando o estado mudar.`, link: '/perfil?aba=candidaturas' }) : null,
      ])
      return res.status(200).json({ ok: true })
    }

    // ── Daqui para baixo é preciso sessão ──
    const user = await utilizadorDe(req)
    if (!user) return res.status(401).json({ error: 'Sessão inválida. Entra novamente.' })
    if (limiteExcedido(`conta:${user.id}`, 90)) return res.status(429).json({ error: 'Demasiados pedidos seguidos. Espera um momento.' })

    if (req.method === 'GET' && accao === 'contadores') {
      return res.status(200).json(await contadores(user.id))
    }

    if (req.method === 'GET' && accao === 'resumo') {
      const [perfilRes, candidaturas, conta] = await Promise.all([
        sb.from('perfis').select('*').eq('user_id', user.id).maybeSingle(),
        seguro(sb.from('candidaturas').select('referencia, equipa, projecto, municipio, area, whatsapp, email, descricao, status, created_at, admin_nota, avaliado_em, selo_tecnocrata, origem, versao').eq('user_id', user.id).order('created_at', { ascending: false })),
        contadores(user.id),
      ])
      const refs = candidaturas.map((c) => c.referencia)
      const hist = refs.length
        ? await seguro(sb.from('candidatura_historico').select('referencia, versao, status, evento, autor_tipo, criado_em, detalhes').in('referencia', refs).order('criado_em', { ascending: true }))
        : []
      const perfil = perfilRes.data || null
      return res.status(200).json({
        perfil: perfil ? { ...perfil, foto_url: await fotoAssinada(perfil.foto_path) } : null,
        nome: nomeDe(user, perfil),
        email: user.email,
        candidaturas: candidaturas.map((c) => ({
          ...c,
          historico: hist.filter((h) => h.referencia === c.referencia).map((h) => ({
            versao: h.versao, status: h.status, evento: h.evento, autor_tipo: h.autor_tipo, criado_em: h.criado_em,
            nota: h.detalhes?.nota || null,
          })),
        })),
        contadores: conta,
      })
    }

    if (req.method === 'GET' && accao === 'mensagens') {
      const { data, error } = await sb.from('mensagens').select('id, autor_tipo, autor_nome, conteudo, referencia, criado_em, lida_admin')
        .eq('user_id', user.id).order('criado_em', { ascending: true }).limit(400)
      if (error) {
        if (tabelaEmFalta(error)) return res.status(200).json({ mensagens: [], migracao_pendente: true })
        throw error
      }
      await sb.from('mensagens').update({ lida_utilizador: true }).eq('user_id', user.id).eq('autor_tipo', 'admin').eq('lida_utilizador', false)
      return res.status(200).json({ mensagens: data || [] })
    }

    if (req.method === 'GET' && accao === 'notificacoes') {
      const { data, error } = await sb.from('notificacoes').select('id, tipo, titulo, corpo, link, lida, criado_em')
        .eq('destino', 'utilizador').eq('user_id', user.id).order('criado_em', { ascending: false }).limit(60)
      if (error) {
        if (tabelaEmFalta(error)) return res.status(200).json({ notificacoes: [], migracao_pendente: true })
        throw error
      }
      return res.status(200).json({ notificacoes: data || [] })
    }

    if (req.method === 'POST' && accao === 'notificacoes_lidas') {
      const ids = Array.isArray(corpo.ids) ? corpo.ids.filter((id) => UUID.test(String(id))).slice(0, 200) : null
      let q = sb.from('notificacoes').update({ lida: true }).eq('destino', 'utilizador').eq('user_id', user.id).eq('lida', false)
      if (ids?.length) q = q.in('id', ids)
      const { error } = await q
      if (error && !tabelaEmFalta(error)) throw error
      return res.status(200).json({ ok: true })
    }

    if (req.method === 'POST' && accao === 'mensagem') {
      if (limiteExcedido(`msg:${user.id}`, 8)) return res.status(429).json({ error: 'Estás a enviar mensagens muito depressa. Espera um minuto.' })
      const conteudo = String(corpo.conteudo || '').trim().slice(0, 3000)
      if (!conteudo) return res.status(400).json({ error: 'Escreve a mensagem.' })
      let referencia = corpo.referencia ? String(corpo.referencia).slice(0, 20) : null
      if (referencia) {
        const { data: dono } = await sb.from('candidaturas').select('referencia').eq('referencia', referencia).eq('user_id', user.id).maybeSingle()
        if (!dono) referencia = null
      }
      const { data: perfil } = await sb.from('perfis').select('nome').eq('user_id', user.id).maybeSingle()
      const nome = nomeDe(user, perfil)
      const { data, error } = await sb.from('mensagens').insert({
        user_id: user.id, autor_tipo: 'utilizador', autor_nome: nome, conteudo, referencia, lida_utilizador: true,
      }).select('id, autor_tipo, autor_nome, conteudo, referencia, criado_em, lida_admin').single()
      if (error) {
        if (tabelaEmFalta(error)) return res.status(503).json({ error: 'As mensagens ainda não estão activas. Tenta mais tarde.' })
        throw error
      }
      await Promise.all([
        notificar({ destino: 'admin', tipo: 'mensagem', titulo: `Mensagem de ${nome}`, corpo: conteudo.slice(0, 160), link: `/mensagens?u=${user.id}` }),
        auditar({ actor_tipo: 'utilizador', actor: user.id, actor_nome: nome, accao: 'mensagem.enviar', alvo_tipo: 'suporte', alvo_id: user.id, detalhes: { referencia }, ip }),
      ])
      return res.status(200).json({ ok: true, mensagem: data })
    }

    if (req.method === 'POST' && accao === 'perfil') {
      const patch = { user_id: user.id, actualizado_em: new Date().toISOString() }
      const texto = (v, max) => (v == null ? null : String(v).trim().slice(0, max) || null)
      if ('nome' in corpo) patch.nome = texto(corpo.nome, 120)
      if ('telefone' in corpo) patch.telefone = texto(corpo.telefone, 30)
      if ('whatsapp' in corpo) patch.whatsapp = texto(corpo.whatsapp, 30)
      if ('municipio' in corpo) patch.municipio = texto(corpo.municipio, 60)
      if ('bio' in corpo) patch.bio = texto(corpo.bio, 600)
      if ('contacto_preferido' in corpo) patch.contacto_preferido = ['email', 'whatsapp', 'plataforma'].includes(corpo.contacto_preferido) ? corpo.contacto_preferido : 'email'
      if ('aceita_notificacoes' in corpo) patch.aceita_notificacoes = Boolean(corpo.aceita_notificacoes)
      if ('perfil_publico' in corpo) patch.perfil_publico = Boolean(corpo.perfil_publico)
      if ('campos_publicos' in corpo) patch.campos_publicos = Array.isArray(corpo.campos_publicos) ? corpo.campos_publicos.filter((c) => CAMPOS_PUBLICOS.includes(c)) : []
      if (patch.whatsapp && patch.whatsapp.replace(/\D/g, '').length < 9) return res.status(400).json({ error: 'Número de WhatsApp inválido.' })
      const { data, error } = await sb.from('perfis').upsert(patch, { onConflict: 'user_id' }).select('*').single()
      if (error) {
        if (tabelaEmFalta(error)) return res.status(503).json({ error: 'O perfil alargado ainda não está activo. Tenta mais tarde.' })
        throw error
      }
      // Mantém o nome igual na conta (o admin e os emails usam user_metadata.nome)
      if (patch.nome && patch.nome !== user.user_metadata?.nome) {
        await sb.auth.admin?.updateUserById(user.id, { user_metadata: { ...user.user_metadata, nome: patch.nome } }).catch(() => {})
      }
      await auditar({ actor_tipo: 'utilizador', actor: user.id, actor_nome: patch.nome || nomeDe(user), accao: 'perfil.actualizar', alvo_tipo: 'utilizador', alvo_id: user.id, detalhes: { campos: Object.keys(patch).filter((k) => k !== 'user_id' && k !== 'actualizado_em') }, ip })
      return res.status(200).json({ ok: true, perfil: { ...data, foto_url: await fotoAssinada(data.foto_path) } })
    }

    return res.status(400).json({ error: 'Acção desconhecida.' })
  } catch (e) {
    console.error('[conta]', accao, e?.message)
    return res.status(500).json({ error: 'Erro interno. Tenta novamente.' })
  }
}

