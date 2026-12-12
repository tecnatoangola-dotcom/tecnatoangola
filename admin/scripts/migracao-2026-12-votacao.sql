-- Votação pública dos projectos TECNATO (Dezembro 2026) — idempotente.
--
-- votacao_projetos : a "montra" de cada projecto aprovado (editada no admin, aba Voto).
--                    Nasce automaticamente quando uma candidatura passa a "aprovada".
-- votacao_votos    : 1 voto por eleitor, por projecto, por dia (hora de Luanda).
--                    O eleitor é guardado só como hash (email/WhatsApp nunca em claro).
-- votacao_codigos  : códigos de confirmação enviados por email/WhatsApp (só o hash).
--
-- RLS activa e SEM políticas: só a service key (APIs do site e do admin) acede.
-- O número de votos nunca é exposto ao público.

begin;

create table if not exists public.votacao_projetos (
  id uuid primary key default gen_random_uuid(),
  referencia text unique references public.candidaturas(referencia) on delete set null,
  slug text unique not null,
  nome text not null,
  equipa text,
  municipio text,
  area text,
  resumo text,
  descricao text,
  capa_url text,
  prototipo_urls jsonb not null default '[]'::jsonb,
  membros jsonb not null default '[]'::jsonb,
  redes jsonb not null default '{}'::jsonb,
  video_url text,
  estado text not null default 'rascunho' check (estado in ('rascunho', 'publicado', 'oculto')),
  destaque boolean not null default false,
  ordem integer not null default 0,
  criado_em timestamptz not null default now(),
  actualizado_em timestamptz not null default now(),
  publicado_em timestamptz,
  actualizado_por text
);
create index if not exists votacao_projetos_estado_idx on public.votacao_projetos (estado, ordem);

create table if not exists public.votacao_votos (
  id bigserial primary key,
  projeto_id uuid not null references public.votacao_projetos(id) on delete cascade,
  eleitor text not null,
  dia date not null,
  canal text not null check (canal in ('email', 'whatsapp')),
  ip text,
  criado_em timestamptz not null default now(),
  unique (projeto_id, eleitor, dia)
);
create index if not exists votacao_votos_projeto_idx on public.votacao_votos (projeto_id, dia);
create index if not exists votacao_votos_ip_idx on public.votacao_votos (ip, dia);

create table if not exists public.votacao_codigos (
  id bigserial primary key,
  destino_hash text not null,
  destino_mascara text,
  canal text not null check (canal in ('email', 'whatsapp')),
  codigo_hash text not null,
  expira_em timestamptz not null,
  tentativas integer not null default 0,
  usado boolean not null default false,
  ip text,
  criado_em timestamptz not null default now()
);
create index if not exists votacao_codigos_destino_idx on public.votacao_codigos (destino_hash, criado_em desc);
create index if not exists votacao_codigos_ip_idx on public.votacao_codigos (ip, criado_em desc);

alter table public.votacao_projetos enable row level security;
alter table public.votacao_votos enable row level security;
alter table public.votacao_codigos enable row level security;

-- Totais por projecto para o admin (nunca exposto ao site).
create or replace view public.votacao_totais as
  select
    p.id as projeto_id,
    count(v.id)::int as total,
    count(v.id) filter (where v.dia = (now() at time zone 'Africa/Luanda')::date)::int as hoje,
    count(v.id) filter (where v.dia > (now() at time zone 'Africa/Luanda')::date - 7)::int as semana,
    count(distinct v.eleitor)::int as eleitores
  from public.votacao_projetos p
  left join public.votacao_votos v on v.projeto_id = p.id
  group by p.id;

revoke all on public.votacao_totais from anon, authenticated;

commit;

notify pgrst, 'reload schema';
