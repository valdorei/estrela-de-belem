-- Execute este SQL no "SQL Editor" do seu projeto Supabase
-- Cria a tabela de ranking geral compartilhado entre todos os jogadores

create table if not exists public.scores (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 24),
  score integer not null check (score >= 0 and score <= 500000),
  stars integer not null default 0 check (stars >= 0 and stars <= 10000),
  kills integer not null default 0 check (kills >= 0 and kills <= 10000),
  magi_name text not null check (char_length(magi_name) between 1 and 20),
  gift text not null default '',
  gift_icon text not null default '',
  stage integer not null default 1 check (stage between 1 and 4),
  total_stages integer not null default 4,
  reached_bethlehem boolean not null default false,
  duel_result text default null check (duel_result is null or duel_result in ('win', 'loss')),
  created_at timestamptz not null default now()
);

create index if not exists idx_scores_rank
  on public.scores (score desc, stars desc, created_at desc);

-- Garante acesso explícito da Data API aos papéis públicos (sempre com RLS ativo!)
grant usage on schema public to anon, authenticated;
grant select, insert on public.scores to anon, authenticated;

alter table public.scores enable row level security;

-- Todos podem ler o ranking geral
drop policy if exists "Leitura publica do ranking" on public.scores;
create policy "Leitura publica do ranking"
  on public.scores
  for select
  to anon, authenticated
  using (true);

-- Todos podem registrar uma nova pontuação
drop policy if exists "Insercao publica de score" on public.scores;
create policy "Insercao publica de score"
  on public.scores
  for insert
  to anon, authenticated
  with check (
    char_length(name) between 1 and 24
    and score >= 0
    and score <= 500000
    and stars >= 0
    and stars <= 10000
    and kills >= 0
    and kills <= 10000
    and stage between 1 and 4
  );

-- Habilita atualização em tempo real no ranking
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'scores'
  ) then
    alter publication supabase_realtime add table public.scores;
  end if;
end $$;
