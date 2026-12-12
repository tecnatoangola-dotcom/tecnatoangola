# TECNATO — Monorepo

Plataforma de identificação, valorização e visibilidade de talentos, projectos e
iniciativas (Luanda, Angola). Este repositório contém os dois projectos:

| Pasta | Projecto | Stack | Portas (dev) |
| --- | --- | --- | --- |
| `site/` | Landing + candidaturas (PT-AO) | Vite + React + Tailwind v4 | `5174` |
| `admin/` | CRM / painel administrativo | Express + React + Recharts | UI `5175`, API `5200` |

## Desenvolvimento local

```powershell
# Raiz — lint de todo o monorepo (site + admin)
npm install
npm run lint

# Site
cd site; npm install; npm run dev -- --port 5174 --strictPort

# Admin (API + UI em paralelo)
cd admin; npm install; npm run dev
```

### Ficheiros `.env` (nunca commitados)

- `site/.env` — ver `site/.env.example`:
  - `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_SUPABASE_BUCKET=candidaturas`, `VITE_MAX_VIDEO_MB=50`
- `admin/.env` — ver `admin/.env.example`:
  - `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `SUPABASE_BUCKET`, `SUPABASE_BUCKET_PERFIS`
  - `ADMIN_SECRET`, `ADMIN_USERS` (JSON com hashes scrypt), `ADMIN_ORIGIN`

## Publicar no Netlify (2 sites, 1 repositório)

1. **Site TECNATO**
   - *Base directory:* `site`
   - Build: `npm run build` · Publish: `dist` (lidos do `site/netlify.toml`)
   - Env vars: `SUPABASE_URL`, `SUPABASE_SERVICE_KEY` (conteúdo do site via `/api/conteudo`), `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_SUPABASE_BUCKET=candidaturas`, `VITE_MAX_VIDEO_MB=50`
2. **Admin CRM**
   - *Base directory:* `admin`
   - Build: `npm run build` · Publish: `dist` · Functions: `netlify/functions`
   - Env vars: `NODE_ENV=production`, `ADMIN_ORIGIN=https://<dominio-admin>`, `ADMIN_SECRET`, `ADMIN_USERS`, `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `SUPABASE_BUCKET=candidaturas`, `SUPABASE_BUCKET_PERFIS=perfis`
   - Depois de criar o site admin, copia o domínio gerado para `ADMIN_ORIGIN` e para o CORS do servidor.

## Editor do site (aba «Site» no CRM)

- O CRM tem a aba **Site** (5 sub-abas: Hero, Galeria, Candidatura, Quem somos, Parceiros) para editar textos, fotos e o vídeo da página de candidatura sem tocar no código.
- Conteúdo guardado na tabela Supabase `site_conteudo` (RLS com leitura pública; escrita só via *service key* da API admin) e ficheiros no bucket público `site` (setup: `node admin/scripts/setup-site-conteudo.mjs`).
- O site lê o conteúdo em `GET /api/conteudo` — function Netlify em produção e middleware do Vite em dev — que consulta a tabela com a `SUPABASE_SERVICE_KEY` (variáveis `SUPABASE_URL` + `SUPABASE_SERVICE_KEY` no `site/.env` e no Netlify). O browser nunca vê a chave e a anon key **não** é necessária para o conteúdo; cai nos valores por omissão (`site/src/lib/conteudo.js`) se a chamada falhar.

## Segurança

- Sessão admin em cookie httpOnly (`SameSite=Strict`, `Secure` em produção).
- Senhas admin guardadas como hashes **scrypt** (plaintext rejeitado em produção).
- Rate limit no login, CORS restrito a `ADMIN_ORIGIN`, headers de segurança (CSP, nosniff, DENY).
- `.env` fora do git (`.gitignore` cobre `.env` e `.env.*` em todo o repositório).

## Tecnocrata, perfil e operação (Dezembro 2026)

### 1. Migração da base de dados (obrigatória, uma vez)

Corre `admin/scripts/migracao-2026-12-tecnocrata.sql` no **SQL Editor do Supabase**
(ou `cd admin; node scripts/migracao-2026-12-tecnocrata.mjs` com `DB_HOST`/`DB_USER`/`DB_PASSWORD` no `admin/.env`).
É idempotente. Cria: `auditoria`, `mensagens`, `notificacoes`, `candidatura_historico`,
`tecnocrata_memorias`, `tecnocrata_rascunhos` e as colunas `selo_tecnocrata`, `origem`, `versao`
(candidaturas) e de contacto/perfil público (perfis). Tudo com RLS: só a service key lhes acede.
Sem a migração o site e o admin continuam a funcionar; as abas novas mostram um aviso.

### 2. Variáveis de ambiente novas

- **Site (Vercel):** `SUPABASE_URL` e `SUPABASE_SERVICE_KEY` (já existiam) são agora usadas também por
  `/api/conta` e `/api/tecnocrata`. Opcional: `TECNOCRATA_MODEL` (por omissão usa `NVIDIA_MODEL`).
- Nada muda no admin.

### 3. O que existe

- **Site:** `/tecnocrata` (agente de candidatura com memória, rascunho automático, validação em tempo real,
  vídeo até 50 MB com compressão automática, pré-visualização, gravação pela câmara, sugestão de WhatsApp
  após 3 falhas, comprovativo PDF e selo Tecnocrata); `/perfil` com abas (candidaturas com histórico e
  versões, mensagens, notificações, dados de contacto, perfil público); `/p/<id>` perfil público;
  modo claro/escuro.
- **Admin:** modo claro/escuro, navegação com ícones e contadores, notificações, abas novas
  **Tecnocrata** (rascunhos), **Mensagens** (suporte em tempo real) e **Auditoria**; candidaturas com
  filtros avançados (selo, tipo, datas, utilizador), acção em massa no servidor, histórico de versões;
  perfil completo do utilizador editável; exportação CSV/PDF em todas as abas.
- A câmara precisa de `Permissions-Policy: camera=(self), microphone=(self)` (já em `site/vercel.json`).

