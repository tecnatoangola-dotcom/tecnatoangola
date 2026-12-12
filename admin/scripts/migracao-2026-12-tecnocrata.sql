-- TECNATO — Migração Dezembro 2026
-- Agente Tecnocrata, selo Tecnocrata, perfil do utilizador, mensagens,
-- notificações, histórico de versões das candidaturas e log de auditoria.
--
-- Como correr (uma vez, no projecto de produção):
--   a) Supabase → SQL Editor → colar este ficheiro → Run;  ou
--   b) node admin/scripts/migracao-2026-12-tecnocrata.mjs  (usa DB_HOST/DB_USER/... do admin/.env)
--
-- É idempotente: pode correr várias vezes sem estragar nada.
-- Todas as tabelas novas ficam com RLS activa e SEM políticas: só a service key
-- (API do admin e funções do site na Vercel) lhes acede. O browser nunca as lê
-- directamente — passa sempre por /api/conta e /api/tecnocrata, que validam a sessão.

begin;

-- ── 1. Candidaturas: selo, origem, versão ─────────────────────────────────
alter table public.candidaturas add column if not exists selo_tecnocrata boolean not null default false;
alter table public.candidaturas add column if not exists origem text not null default 'formulario'; -- formulario | tecnocrata
alter table public.candidaturas add column if not exists versao int not null default 1;
alter table public.candidaturas add column if not exists actualizado_em timestamptz;
create index if not exists idx_candidaturas_selo on public.candidaturas(selo_tecnocrata);
create index if not exists idx_candidaturas_user on public.candidaturas(user_id);
create index if not exists idx_candidaturas_created on public.candidaturas(created_at);

-- ── 2. Histórico de versões e estados de cada candidatura ─────────────────
create table if not exists public.candidatura_historico (
  id bigint generated always as identity primary key,
  referencia text not null,
  versao int not null default 1,
  status text,
  evento text not null,                       -- criada | estado | nota | edicao
  autor_tipo text not null default 'sistema', -- utilizador | admin | tecnocrata | sistema
  autor text,
  detalhes jsonb not null default '{}'::jsonb,
  criado_em timestamptz not null default now()
);
create index if not exists idx_cand_hist_ref on public.candidatura_historico(referencia, criado_em);

-- ── 3. Log de auditoria (quem alterou o quê e quando) ─────────────────────
create table if not exists public.auditoria (
  id bigint generated always as identity primary key,
  actor_tipo text not null,      -- admin | utilizador | tecnocrata | sistema
  actor text,                    -- email do admin ou id do utilizador
  actor_nome text,
  accao text not null,           -- ex.: candidatura.estado, perfil.actualizar, mensagem.enviar
  alvo_tipo text,                -- candidatura | utilizador | site | mensagem | rascunho
  alvo_id text,
  detalhes jsonb not null default '{}'::jsonb,
  ip text,
  criado_em timestamptz not null default now()
);
create index if not exists idx_auditoria_criado on public.auditoria(criado_em desc);
create index if not exists idx_auditoria_alvo on public.auditoria(alvo_tipo, alvo_id);
create index if not exists idx_auditoria_actor on public.auditoria(actor_tipo, actor);

-- ── 4. Mensagens directas utilizador ⇄ admin/suporte ──────────────────────
create table if not exists public.mensagens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  autor_tipo text not null,      -- utilizador | admin
  autor_nome text,
  conteudo text not null,
  referencia text,               -- candidatura relacionada (opcional)
  lida_utilizador boolean not null default false,
  lida_admin boolean not null default false,
  criado_em timestamptz not null default now()
);
create index if not exists idx_mensagens_user on public.mensagens(user_id, criado_em);
create index if not exists idx_mensagens_nao_lidas_admin on public.mensagens(lida_admin) where lida_admin = false;

-- ── 5. Notificações internas ──────────────────────────────────────────────
create table if not exists public.notificacoes (
  id uuid primary key default gen_random_uuid(),
  destino text not null,         -- utilizador | admin
  user_id uuid,                  -- obrigatório quando destino = utilizador
  tipo text not null,            -- candidatura | mensagem | tecnocrata | sistema
  titulo text not null,
  corpo text,
  link text,
  lida boolean not null default false,
  criado_em timestamptz not null default now()
);
create index if not exists idx_notif_user on public.notificacoes(user_id, lida, criado_em desc);
create index if not exists idx_notif_admin on public.notificacoes(destino, lida, criado_em desc);

-- ── 6. Memórias persistentes da Tecnocrata (1 linha por utilizador) ───────
create table if not exists public.tecnocrata_memorias (
  user_id uuid primary key,
  factos jsonb not null default '{}'::jsonb,   -- nome, equipa, contactos, candidaturas, preferências
  resumo text,                                 -- onde ficou o percurso do utilizador
  total_sessoes int not null default 0,
  criado_em timestamptz not null default now(),
  actualizado_em timestamptz not null default now()
);

-- ── 7. Rascunhos automáticos da Tecnocrata ────────────────────────────────
create table if not exists public.tecnocrata_rascunhos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  referencia text not null unique,             -- reservada logo no início (pasta do vídeo)
  dados jsonb not null default '{}'::jsonb,    -- campos da candidatura ditos pelo utilizador
  em_falta text[] not null default '{}',
  progresso int not null default 0,            -- 0–100
  estado text not null default 'em_curso',     -- em_curso | submetido | abandonado
  tentativas_video int not null default 0,
  conversa_id uuid,
  criado_em timestamptz not null default now(),
  actualizado_em timestamptz not null default now(),
  submetido_em timestamptz
);
create index if not exists idx_rascunhos_user on public.tecnocrata_rascunhos(user_id, estado);
create index if not exists idx_rascunhos_estado on public.tecnocrata_rascunhos(estado, actualizado_em desc);

-- ── 8. Conversas: ligação à conta e modo (geral | candidatura) ────────────
alter table public.ai_conversas add column if not exists user_id uuid;
alter table public.ai_conversas add column if not exists modo text not null default 'geral';
create index if not exists idx_ai_conversas_user on public.ai_conversas(user_id, actualizado_em desc);

-- ── 9. Perfil do utilizador: comunicação directa e perfil público ─────────
alter table public.perfis add column if not exists telefone text;
alter table public.perfis add column if not exists whatsapp text;
alter table public.perfis add column if not exists municipio text;
alter table public.perfis add column if not exists bio text;
alter table public.perfis add column if not exists contacto_preferido text not null default 'email'; -- email | whatsapp | plataforma
alter table public.perfis add column if not exists aceita_notificacoes boolean not null default true;
alter table public.perfis add column if not exists perfil_publico boolean not null default false;
alter table public.perfis add column if not exists campos_publicos text[] not null default '{}';
alter table public.perfis add column if not exists actualizado_em timestamptz;

-- ── 10. RLS nas tabelas novas (sem políticas = só service key) ────────────
alter table public.candidatura_historico enable row level security;
alter table public.auditoria enable row level security;
alter table public.mensagens enable row level security;
alter table public.notificacoes enable row level security;
alter table public.tecnocrata_memorias enable row level security;
alter table public.tecnocrata_rascunhos enable row level security;

-- Histórico inicial: uma linha "criada" para cada candidatura que ainda não tem.
insert into public.candidatura_historico (referencia, versao, status, evento, autor_tipo, autor, criado_em)
select c.referencia, 1, 'submetida', 'criada', 'utilizador', c.user_id::text, c.created_at
  from public.candidaturas c
 where not exists (select 1 from public.candidatura_historico h where h.referencia = c.referencia);

commit;

-- O PostgREST precisa de recarregar o schema para ver as colunas novas.
notify pgrst, 'reload schema';
