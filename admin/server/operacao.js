// Operação do CRM: auditoria, notificações, histórico de versões, acção em massa,
// mensagens directas (suporte), rascunhos da Tecnocrata e perfil detalhado.
//
// Todas as escritas de registo (auditoria, histórico, notificações) são "melhor
// esforço": se a migração ainda não tiver sido aplicada, o painel continua a
// funcionar e só regista um aviso no log.

import { configTempoReal, sinal, topicoAdmin, topicoUtilizador } from './tempoReal.js'

export const NOME_IA = 'Assistente TECNATO · IA'

const ESTADOS = ['submetida', 'em_verificacao', 'aprovada', 'rejeitada']
const ESTADO_LABEL = {
  submetida: 'Enviada',
  em_verificacao: 'Em verificação',
  aprovada: 'Aprovada',
  rejeitada: 'Não seleccionada',
}
const CAMPOS_PERFIL = ['nome', 'telefone', 'whatsapp', 'municipio', 'bio', 'contacto_preferido', 'aceita_notificacoes', 'perfil_publico', 'campos_publicos']
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function ipDe(req) {
  return String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.ip || null
}

function tabelaEmFalta(error) {
  const msg = String(error?.message || '')
  return error?.code === '42P01' || error?.code === 'PGRST205' || /does not exist|could not find the table/i.test(msg)
}

export function criarRegistos(sb) {
  async function auditar(entrada) {
    if (!sb) return
    try {
      const { error } = await sb.from('auditoria').insert({
        actor_tipo: entrada.actor_tipo || 'admin',
        actor: entrada.actor ? String(entrada.actor).slice(0, 200) : null,
        actor_nome: entrada.actor_nome ? String(entrada.actor_nome).slice(0, 200) : null,
        accao: String(entrada.accao).slice(0, 80),
        alvo_tipo: entrada.alvo_tipo || null,
        alvo_id: entrada.alvo_id ? String(entrada.alvo_id).slice(0, 120) : null,
        detalhes: entrada.detalhes || {},
        ip: entrada.ip || null,
      })
      if (error) throw error
    } catch (e) {
      console.warn('[auditoria] não registado:', e.message)
    }
  }

  async function notificar(entrada) {
    if (!sb) return
    try {
      const { error } = await sb.from('notificacoes').insert({
        destino: entrada.destino,
        user_id: entrada.user_id || null,
        tipo: entrada.tipo || 'sistema',
        titulo: String(entrada.titulo).slice(0, 200),
        corpo: entrada.corpo ? String(entrada.corpo).slice(0, 1000) : null,
        link: entrada.link || null,
      })
      if (error) throw error
      const topico = entrada.destino === 'admin' ? topicoAdmin() : entrada.user_id ? topicoUtilizador(entrada.user_id) : null
      await sinal(topico, entrada.tipo || 'sistema', { titulo: String(entrada.titulo).slice(0, 120) })
    } catch (e) {
      console.warn('[notificacoes] não registada:', e.message)
    }
  }

  async function historico(entrada) {
    if (!sb) return
    try {
      const { error } = await sb.from('candidatura_historico').insert({
        referencia: entrada.referencia,
        versao: entrada.versao || 1,
        status: entrada.status || null,
        evento: entrada.evento,
        autor_tipo: entrada.autor_tipo || 'admin',
        autor: entrada.autor || null,
        detalhes: entrada.detalhes || {},
      })
      if (error) throw error
    } catch (e) {
      console.warn('[historico] não registado:', e.message)
    }
  }

  return { auditar, notificar, historico }
}

// Actualiza uma candidatura (estado + nota), sobe a versão e regista tudo.
export async function decidirCandidatura({ sb, registos, admin, ip, referencia, status, nota }) {
  const { data: actual, error: errLer } = await sb
    .from('candidaturas')
    .select('*')
    .eq('referencia', referencia)
    .maybeSingle()
  if (errLer) throw errLer
  if (!actual) {
    const erro = new Error('Candidatura não encontrada.')
    erro.status = 404
    throw erro
  }

  const notaFinal = typeof nota === 'string' ? nota.trim().slice(0, 4000) : actual.admin_nota
  const mudouEstado = actual.status !== status
  const mudouNota = (actual.admin_nota || '') !== (notaFinal || '')
  const versao = (Number(actual.versao) || 1) + (mudouEstado || mudouNota ? 1 : 0)
  const agora = new Date().toISOString()

  const patch = {
    status,
    admin_nota: notaFinal || null,
    avaliado_em: agora,
    avaliado_por: admin.name,
  }
  // Colunas da migração: só as envia se existirem na linha.
  if ('versao' in actual) patch.versao = versao
  if ('actualizado_em' in actual) patch.actualizado_em = agora

  const { data, error } = await sb.from('candidaturas').update(patch).eq('referencia', referencia).select().single()
  if (error) throw error

  if (mudouEstado || mudouNota) {
    await Promise.all([
      registos.historico({
        referencia,
        versao,
        status,
        evento: mudouEstado ? 'estado' : 'nota',
        autor_tipo: 'admin',
        autor: admin.name,
        detalhes: { de: actual.status, para: status, nota: notaFinal || null },
      }),
      registos.auditar({
        actor_tipo: 'admin',
        actor: admin.email,
        actor_nome: admin.name,
        accao: mudouEstado ? 'candidatura.estado' : 'candidatura.nota',
        alvo_tipo: 'candidatura',
        alvo_id: referencia,
        detalhes: { de: actual.status, para: status, nota: notaFinal || null, selo: Boolean(actual.selo_tecnocrata) },
        ip,
      }),
      actual.user_id
        ? registos.notificar({
            destino: 'utilizador',
            user_id: actual.user_id,
            tipo: 'candidatura',
            titulo: 'A tua candidatura foi actualizada',
            corpo: mudouEstado
              ? `${actual.projecto} (${referencia}) está agora: ${ESTADO_LABEL[status] || status}.`
              : `A equipa TECNATO deixou uma nota na candidatura ${referencia}.`,
            link: '/perfil?aba=candidaturas',
          })
        : null,
    ])
  }
  return data
}

export function registarRotasOperacao(app, ctx) {
  const { sb, requireAdmin, requireService, asyncRoute, listAllUsers, BUCKET_PERFIS } = ctx
  const registos = criarRegistos(sb)

  // ── Contadores para os indicadores da navegação ──
  app.get('/api/contadores', requireAdmin, requireService, asyncRoute(async (_req, res) => {
    const contar = (q) => q.then((r) => (r.error ? 0 : r.count || 0)).catch(() => 0)
    const [novas, mensagens, notificacoes, rascunhos, selo] = await Promise.all([
      contar(sb.from('candidaturas').select('referencia', { count: 'exact', head: true }).eq('status', 'submetida')),
      contar(sb.from('mensagens').select('id', { count: 'exact', head: true }).eq('autor_tipo', 'utilizador').eq('lida_admin', false)),
      contar(sb.from('notificacoes').select('id', { count: 'exact', head: true }).eq('destino', 'admin').eq('lida', false)),
      contar(sb.from('tecnocrata_rascunhos').select('id', { count: 'exact', head: true }).eq('estado', 'em_curso')),
      contar(sb.from('candidaturas').select('referencia', { count: 'exact', head: true }).eq('selo_tecnocrata', true).eq('status', 'submetida')),
    ])
    res.json({ novas, mensagens, notificacoes, rascunhos, selo_novas: selo })
  }))

  // ── Notificações do admin ──
  app.get('/api/notificacoes', requireAdmin, requireService, asyncRoute(async (_req, res) => {
    const { data, error } = await sb
      .from('notificacoes')
      .select('*')
      .eq('destino', 'admin')
      .order('criado_em', { ascending: false })
      .limit(60)
    if (error) {
      if (tabelaEmFalta(error)) return res.json({ notificacoes: [], migracao_pendente: true })
      throw error
    }
    res.json({ notificacoes: data || [] })
  }))

  app.post('/api/notificacoes/lidas', requireAdmin, requireService, asyncRoute(async (req, res) => {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.filter((id) => UUID.test(String(id))).slice(0, 200) : null
    let query = sb.from('notificacoes').update({ lida: true }).eq('destino', 'admin').eq('lida', false)
    if (ids?.length) query = query.in('id', ids)
    const { error } = await query
    if (error && !tabelaEmFalta(error)) throw error
    res.json({ ok: true })
  }))

  // ── Log de auditoria ──
  app.get('/api/auditoria', requireAdmin, requireService, asyncRoute(async (req, res) => {
    const { actor_tipo, accao, alvo, de, ate, q } = req.query || {}
    const limite = Math.min(Math.max(Number(req.query.limite) || 300, 1), 1000)
    let query = sb.from('auditoria').select('*').order('criado_em', { ascending: false }).limit(limite)
    if (actor_tipo && actor_tipo !== 'todos') query = query.eq('actor_tipo', String(actor_tipo))
    if (accao && accao !== 'todas') query = query.ilike('accao', `${String(accao).replace(/[%_]/g, '')}%`)
    if (alvo) query = query.eq('alvo_id', String(alvo))
    if (de) query = query.gte('criado_em', String(de))
    if (ate) query = query.lte('criado_em', String(ate))
    if (q) {
      const termo = String(q).replace(/[%_,()]/g, ' ').trim().slice(0, 80)
      if (termo) query = query.or(`actor.ilike.%${termo}%,actor_nome.ilike.%${termo}%,alvo_id.ilike.%${termo}%`)
    }
    const { data, error } = await query
    if (error) {
      if (tabelaEmFalta(error)) return res.json({ eventos: [], migracao_pendente: true })
      throw error
    }
    res.json({ eventos: data || [] })
  }))

  // ── Acção em massa: aprovar/rejeitar/mover várias candidaturas ──
  app.post('/api/candidaturas/lote', requireAdmin, requireService, asyncRoute(async (req, res) => {
    const { referencias, status, nota } = req.body || {}
    if (!ESTADOS.includes(status)) return res.status(400).json({ error: 'Estado inválido.' })
    const refs = Array.isArray(referencias)
      ? [...new Set(referencias.map(String).filter((r) => /^[A-Z0-9-]{4,40}$/i.test(r)))].slice(0, 200)
      : []
    if (!refs.length) return res.status(400).json({ error: 'Selecciona pelo menos uma candidatura.' })

    const actualizadas = []
    const falhas = []
    for (const referencia of refs) {
      try {
        actualizadas.push(await decidirCandidatura({
          sb, registos, admin: req.admin, ip: ipDe(req), referencia, status,
          nota: typeof nota === 'string' && nota.trim() ? nota : undefined,
        }))
      } catch (e) {
        falhas.push({ referencia, erro: e.message })
      }
    }
    await registos.auditar({
      actor_tipo: 'admin', actor: req.admin.email, actor_nome: req.admin.name,
      accao: 'candidatura.lote', alvo_tipo: 'candidatura', alvo_id: `${refs.length} candidaturas`,
      detalhes: { status, referencias: refs, falhas: falhas.length }, ip: ipDe(req),
    })
    res.json({ ok: true, candidaturas: actualizadas, falhas })
  }))

  // ── Histórico de versões de uma candidatura ──
  app.get('/api/candidaturas/:referencia/historico', requireAdmin, requireService, asyncRoute(async (req, res) => {
    const { data, error } = await sb
      .from('candidatura_historico')
      .select('*')
      .eq('referencia', req.params.referencia)
      .order('criado_em', { ascending: true })
      .limit(200)
    if (error) {
      if (tabelaEmFalta(error)) return res.json({ historico: [], migracao_pendente: true })
      throw error
    }
    res.json({ historico: data || [] })
  }))

  // ── Mensagens directas (suporte) ──
  app.get('/api/mensagens', requireAdmin, requireService, asyncRoute(async (_req, res) => {
    const [{ data, error }, users, perfisRes] = await Promise.all([
      sb.from('mensagens').select('id, user_id, autor_tipo, autor_nome, conteudo, referencia, lida_admin, criado_em')
        .order('criado_em', { ascending: false }).limit(2000),
      listAllUsers(),
      sb.from('perfis').select('user_id, nome'),
    ])
    if (error) {
      if (tabelaEmFalta(error)) return res.json({ conversas: [], migracao_pendente: true })
      throw error
    }
    const userMap = new Map(users.map((u) => [u.id, u]))
    const perfilMap = new Map((perfisRes.data || []).map((p) => [p.user_id, p]))
    const porUser = new Map()
    for (const m of data || []) {
      const conv = porUser.get(m.user_id) || { user_id: m.user_id, ultima: m, nao_lidas: 0, total: 0 }
      conv.total += 1
      if (m.autor_tipo === 'utilizador' && !m.lida_admin) conv.nao_lidas += 1
      porUser.set(m.user_id, conv)
    }
    const conversas = [...porUser.values()].map((c) => {
      const u = userMap.get(c.user_id)
      return {
        ...c,
        nome: perfilMap.get(c.user_id)?.nome || u?.user_metadata?.nome || u?.email || 'Utilizador',
        email: u?.email || null,
      }
    })
    res.json({ conversas })
  }))

  app.get('/api/mensagens/:userId', requireAdmin, requireService, asyncRoute(async (req, res) => {
    const userId = String(req.params.userId)
    if (!UUID.test(userId)) return res.status(400).json({ error: 'Utilizador inválido.' })
    const { data, error } = await sb.from('mensagens').select('*').eq('user_id', userId)
      .order('criado_em', { ascending: true }).limit(500)
    if (error) {
      if (tabelaEmFalta(error)) return res.json({ mensagens: [], migracao_pendente: true })
      throw error
    }
    const { data: marcadas } = await sb.from('mensagens').update({ lida_admin: true }).eq('user_id', userId).eq('lida_admin', false).select('id')
    // O utilizador vê o "lida" na hora
    if (marcadas?.length) await sinal(topicoUtilizador(userId), 'lida')
    res.json({ mensagens: data || [] })
  }))

  app.post('/api/mensagens/:userId', requireAdmin, requireService, asyncRoute(async (req, res) => {
    const userId = String(req.params.userId)
    if (!UUID.test(userId)) return res.status(400).json({ error: 'Utilizador inválido.' })
    const conteudo = String(req.body?.conteudo || '').trim().slice(0, 4000)
    if (!conteudo) return res.status(400).json({ error: 'Escreve a mensagem.' })
    const referencia = req.body?.referencia ? String(req.body.referencia).slice(0, 40) : null
    const { data, error } = await sb.from('mensagens').insert({
      user_id: userId,
      autor_tipo: 'admin',
      autor_nome: req.admin.name || 'Equipa TECNATO',
      conteudo,
      referencia,
      lida_admin: true,
    }).select().single()
    if (error) throw error
    await Promise.all([
      registos.notificar({
        destino: 'utilizador', user_id: userId, tipo: 'mensagem',
        titulo: 'Nova mensagem da equipa TECNATO',
        corpo: conteudo.slice(0, 160),
        link: '/perfil?aba=mensagens',
      }),
      registos.auditar({
        actor_tipo: 'admin', actor: req.admin.email, actor_nome: req.admin.name,
        accao: 'mensagem.enviar', alvo_tipo: 'utilizador', alvo_id: userId,
        detalhes: { referencia, caracteres: conteudo.length }, ip: ipDe(req),
      }),
      sinal(topicoAdmin(), 'mensagem', { user_id: userId }),
    ])
    res.json({ ok: true, mensagem: data })
  }))

  // ── Tempo real: configuração para o browser do painel ──
  app.get('/api/tempo-real', requireAdmin, (_req, res) => {
    res.json(configTempoReal())
  })

  // ── Atendimento por IA nas mensagens (liga/desliga) ──
  // Guardado em site_conteudo('atendimento_ia'): é só um interruptor, sem segredos.
  async function lerAtendimento() {
    const { data } = await sb.from('site_conteudo').select('valor, actualizado_em, actualizado_por').eq('chave', 'atendimento_ia').maybeSingle()
    return { ativo: false, pausa_min: 30, ...(data?.valor || {}), actualizado_em: data?.actualizado_em || null, actualizado_por: data?.actualizado_por || null }
  }
  app.get('/api/atendimento-ia', requireAdmin, requireService, asyncRoute(async (_req, res) => {
    res.json(await lerAtendimento())
  }))
  app.put('/api/atendimento-ia', requireAdmin, requireService, asyncRoute(async (req, res) => {
    const pausa = Math.max(5, Math.min(240, Number(req.body?.pausa_min) || 30))
    const valor = { ativo: Boolean(req.body?.ativo), pausa_min: pausa }
    const { error } = await sb.from('site_conteudo').upsert(
      { chave: 'atendimento_ia', valor, actualizado_em: new Date().toISOString(), actualizado_por: req.admin.email },
      { onConflict: 'chave' },
    )
    if (error) throw error
    await registos.auditar({
      actor_tipo: 'admin', actor: req.admin.email, actor_nome: req.admin.name,
      accao: valor.ativo ? 'atendimento_ia.ligar' : 'atendimento_ia.desligar', alvo_tipo: 'mensagens', alvo_id: 'atendimento_ia', detalhes: valor, ip: ipDe(req),
    })
    await sinal(topicoAdmin(), 'atendimento_ia', { ativo: valor.ativo })
    res.json(await lerAtendimento())
  }))

  // ── Rascunhos da Tecnocrata ──
  app.get('/api/tecnocrata/rascunhos', requireAdmin, requireService, asyncRoute(async (req, res) => {
    const estado = String(req.query.estado || 'todos')
    let query = sb.from('tecnocrata_rascunhos').select('*').order('actualizado_em', { ascending: false }).limit(500)
    if (estado !== 'todos') query = query.eq('estado', estado)
    const [{ data, error }, users] = await Promise.all([query, listAllUsers()])
    if (error) {
      if (tabelaEmFalta(error)) return res.json({ rascunhos: [], migracao_pendente: true })
      throw error
    }
    const userMap = new Map(users.map((u) => [u.id, u]))
    res.json({
      rascunhos: (data || []).map((r) => ({
        ...r,
        user_email: userMap.get(r.user_id)?.email || null,
        user_nome: userMap.get(r.user_id)?.user_metadata?.nome || null,
      })),
    })
  }))

  app.get('/api/tecnocrata/rascunhos/:id/conversa', requireAdmin, requireService, asyncRoute(async (req, res) => {
    const id = String(req.params.id)
    if (!UUID.test(id)) return res.status(400).json({ error: 'Rascunho inválido.' })
    const { data: rascunho, error } = await sb.from('tecnocrata_rascunhos').select('conversa_id').eq('id', id).maybeSingle()
    if (error) throw error
    if (!rascunho?.conversa_id) return res.json({ mensagens: [] })
    const { data: mensagens } = await sb.from('ai_mensagens').select('papel, conteudo, criado_em')
      .eq('conversa_id', rascunho.conversa_id).order('criado_em', { ascending: true }).limit(400)
    res.json({ mensagens: mensagens || [] })
  }))

  // ── Perfil completo de um utilizador (sincronizado com o site) ──
  app.get('/api/users/:id', requireAdmin, requireService, asyncRoute(async (req, res) => {
    const id = String(req.params.id)
    if (!UUID.test(id)) return res.status(400).json({ error: 'Utilizador inválido.' })
    const { data: authData, error: authError } = await sb.auth.admin.getUserById(id)
    if (authError || !authData?.user) return res.status(404).json({ error: 'Utilizador não encontrado.' })
    const u = authData.user
    const seguro = (q) => q.then((r) => (r.error ? [] : r.data || [])).catch(() => [])
    const [perfilRes, candidaturas, memoria, rascunhos, mensagens, notificacoes, auditoria] = await Promise.all([
      sb.from('perfis').select('*').eq('user_id', id).maybeSingle(),
      seguro(sb.from('candidaturas').select('*').eq('user_id', id).order('created_at', { ascending: false })),
      seguro(sb.from('tecnocrata_memorias').select('*').eq('user_id', id)),
      seguro(sb.from('tecnocrata_rascunhos').select('id, referencia, estado, progresso, em_falta, actualizado_em').eq('user_id', id).order('actualizado_em', { ascending: false }).limit(20)),
      seguro(sb.from('mensagens').select('id, autor_tipo, lida_admin, criado_em').eq('user_id', id)),
      seguro(sb.from('notificacoes').select('id, titulo, lida, criado_em').eq('user_id', id).order('criado_em', { ascending: false }).limit(10)),
      seguro(sb.from('auditoria').select('*').or(`alvo_id.eq.${id},actor.eq.${id}`).order('criado_em', { ascending: false }).limit(30)),
    ])
    const refs = candidaturas.map((c) => c.referencia)
    const historico = refs.length
      ? await seguro(sb.from('candidatura_historico').select('*').in('referencia', refs).order('criado_em', { ascending: true }))
      : []
    let fotoUrl = null
    const perfil = perfilRes.data || null
    if (perfil?.foto_path) {
      const { data } = await sb.storage.from(BUCKET_PERFIS).createSignedUrl(perfil.foto_path, 6 * 3600)
      fotoUrl = data?.signedUrl || null
    }
    res.json({
      utilizador: {
        id: u.id,
        email: u.email,
        nome: perfil?.nome || u.user_metadata?.nome || '—',
        criado_em: u.created_at,
        ultimo_login: u.last_sign_in_at || null,
        confirmado: Boolean(u.email_confirmed_at),
        provedor: u.app_metadata?.provider || 'email',
        foto_url: fotoUrl,
      },
      perfil,
      candidaturas: candidaturas.map((c) => ({ ...c, historico: historico.filter((h) => h.referencia === c.referencia) })),
      memoria: memoria[0] || null,
      rascunhos,
      mensagens: { total: mensagens.length, nao_lidas: mensagens.filter((m) => m.autor_tipo === 'utilizador' && !m.lida_admin).length },
      notificacoes,
      auditoria,
    })
  }))

  app.patch('/api/users/:id/perfil', requireAdmin, requireService, asyncRoute(async (req, res) => {
    const id = String(req.params.id)
    if (!UUID.test(id)) return res.status(400).json({ error: 'Utilizador inválido.' })
    const entrada = req.body || {}
    const patch = { user_id: id, actualizado_em: new Date().toISOString() }
    for (const campo of CAMPOS_PERFIL) {
      if (!(campo in entrada)) continue
      const v = entrada[campo]
      if (campo === 'aceita_notificacoes' || campo === 'perfil_publico') patch[campo] = Boolean(v)
      else if (campo === 'campos_publicos') patch[campo] = Array.isArray(v) ? v.map(String).slice(0, 12) : []
      else if (campo === 'contacto_preferido') patch[campo] = ['email', 'whatsapp', 'plataforma'].includes(v) ? v : 'email'
      else patch[campo] = v == null ? null : String(v).trim().slice(0, campo === 'bio' ? 600 : 120) || null
    }
    const { data, error } = await sb.from('perfis').upsert(patch, { onConflict: 'user_id' }).select().single()
    if (error) throw error
    await registos.auditar({
      actor_tipo: 'admin', actor: req.admin.email, actor_nome: req.admin.name,
      accao: 'perfil.actualizar', alvo_tipo: 'utilizador', alvo_id: id,
      detalhes: { campos: Object.keys(patch).filter((k) => k !== 'user_id' && k !== 'actualizado_em') }, ip: ipDe(req),
    })
    res.json({ ok: true, perfil: data })
  }))

  return registos
}

export { ESTADOS, ESTADO_LABEL, ipDe }
