// Aplica a migração de Dezembro 2026 (Tecnocrata, selo, perfil, mensagens,
// notificações, histórico e auditoria). Idempotente.
// Uso (na pasta admin):  node scripts/migracao-2026-12-tecnocrata.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { withDb } from './db.mjs'

const aqui = path.dirname(fileURLToPath(import.meta.url))
const sql = fs.readFileSync(path.join(aqui, 'migracao-2026-12-tecnocrata.sql'), 'utf8')

try {
  await withDb(async (client) => {
    await client.query(sql)
    const { rows } = await client.query(
      `select table_name from information_schema.tables
        where table_schema = 'public'
          and table_name in ('auditoria','mensagens','notificacoes','candidatura_historico','tecnocrata_memorias','tecnocrata_rascunhos')
        order by 1`,
    )
    console.log('OK — tabelas presentes:', rows.map((r) => r.table_name).join(', '))
  })
} catch (e) {
  console.error('ERRO na migração:', e.message)
  process.exitCode = 1
}
