-- AvançaTEC — esquema inicial
-- Princípios: RLS em todas as tabelas, coleta mínima de dados (sem CPF/idade),
-- administração só por papel 'admin' definido no banco (nunca pelo cliente).

create extension if not exists pgcrypto;

-- ───────────────────────── Tipos ─────────────────────────
create type public.user_role as enum ('candidato', 'admin');
create type public.account_status as enum ('ativo', 'suspenso');
create type public.study_status as enum ('cursando', 'egresso');
create type public.opp_type as enum ('estagio', 'aprendiz', 'primeiro_emprego');
create type public.opp_modality as enum ('presencial', 'remoto', 'hibrido');
create type public.opp_status as enum ('rascunho', 'publicada', 'encerrada');
create type public.apply_method as enum ('plataforma', 'link', 'email');
create type public.app_status as enum ('enviada', 'encaminhada', 'em_analise', 'aprovada', 'nao_selecionada', 'cancelada');
create type public.message_kind as enum ('empresa', 'contato');

-- ───────────────────────── Perfis ─────────────────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null default 'candidato',
  account_status public.account_status not null default 'ativo',
  full_name text not null default '' check (char_length(full_name) <= 120),
  email text not null default '' check (char_length(email) <= 254),
  phone text not null default '' check (char_length(phone) <= 30),
  city text not null default '' check (char_length(city) <= 80),
  state text not null default '' check (char_length(state) <= 2),
  course text not null default '' check (char_length(course) <= 120),
  institution text not null default '' check (char_length(institution) <= 160),
  study_status public.study_status,
  graduation_year int check (graduation_year between 1990 and 2100),
  areas text[] not null default '{}' check (cardinality(areas) <= 5),
  summary text not null default '' check (char_length(summary) <= 800),
  skills text[] not null default '{}' check (cardinality(skills) <= 25),
  projects jsonb not null default '[]'::jsonb check (jsonb_typeof(projects) = 'array' and jsonb_array_length(projects) <= 8 and pg_column_size(projects) <= 20000),
  links jsonb not null default '{}'::jsonb check (jsonb_typeof(links) = 'object' and pg_column_size(links) <= 2000),
  resume_path text check (resume_path is null or char_length(resume_path) <= 200),
  consent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Perfil "concluído" = dados mínimos para se candidatar
create or replace function public.profile_completed(p public.profiles)
returns boolean language sql immutable set search_path = '' as $$
  select char_length(trim(p.full_name)) >= 3
     and char_length(trim(p.phone)) >= 8
     and char_length(trim(p.course)) >= 2
     and char_length(trim(p.institution)) >= 2
     and p.study_status is not null
     and cardinality(p.areas) >= 1
     and cardinality(p.skills) >= 3
     and char_length(trim(p.summary)) >= 30
$$;

-- ───────────────────────── Funções de apoio ─────────────────────────
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin' and account_status = 'ativo'
  )
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;

-- Impede que um usuário comum altere papel, status, e-mail ou id
-- Vale para requisições do app (papéis anon/authenticated). Comandos da equipe técnica
-- direto no banco (ex.: promover um administrador) não passam por esta trava.
create or replace function public.protect_profile_columns()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user in ('anon', 'authenticated') and not public.is_admin() then
    new.id := old.id;
    new.role := old.role;
    new.account_status := old.account_status;
    new.email := old.email;
    new.created_at := old.created_at;
    if new.resume_path is not null and new.resume_path not like (old.id::text || '/%') then
      raise exception 'Caminho de currículo inválido';
    end if;
  end if;
  return new;
end $$;

create trigger profiles_protect before update on public.profiles
  for each row execute function public.protect_profile_columns();
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Cria o perfil automaticamente no cadastro (nome vem do metadata, papel sempre candidato)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name, consent_at)
  values (
    new.id,
    coalesce(new.email, ''),
    left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120),
    case when (new.raw_user_meta_data ->> 'consent') = 'true' then now() end
  )
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Mantém o e-mail do perfil em sincronia se o usuário trocar o e-mail
create or replace function public.handle_user_email_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email = coalesce(new.email, '') where id = new.id;
  return new;
end $$;

create trigger on_auth_user_email_changed after update of email on auth.users
  for each row execute function public.handle_user_email_change();

alter table public.profiles enable row level security;

create policy "perfil: dono lê" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));
create policy "perfil: dono atualiza" on public.profiles for update to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()))
  with check (id = (select auth.uid()) or (select public.is_admin()));

-- ───────────────────────── Oportunidades ─────────────────────────
create table public.opportunities (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 3 and 120),
  company text not null check (char_length(company) between 2 and 120),
  company_about text not null default '' check (char_length(company_about) <= 600),
  area text not null check (char_length(area) between 2 and 60),
  type public.opp_type not null,
  modality public.opp_modality not null,
  city text not null default '' check (char_length(city) <= 80),
  state text not null default '' check (char_length(state) <= 2),
  description text not null check (char_length(description) between 20 and 5000),
  requirements text[] not null default '{}' check (cardinality(requirements) <= 20),
  skills text[] not null default '{}' check (cardinality(skills) <= 20),
  courses text[] not null default '{}' check (cardinality(courses) <= 15),
  benefits text not null default '' check (char_length(benefits) <= 1000),
  pay text not null default '' check (char_length(pay) <= 80),
  workload text not null default '' check (char_length(workload) <= 80),
  slots int check (slots between 1 and 999),
  deadline date,
  apply_method public.apply_method not null default 'plataforma',
  apply_url text check (apply_url is null or (apply_url ~* '^https://' and char_length(apply_url) <= 500)),
  apply_email text check (apply_email is null or (apply_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(apply_email) <= 254)),
  -- fonte pública de verificação (ex.: "Confirmada com o RH em 05/12")
  source text not null default '' check (char_length(source) <= 200),
  verified_at timestamptz,
  status public.opp_status not null default 'rascunho',
  published_at timestamptz,
  views int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint apply_target check (
    (apply_method = 'plataforma')
    or (apply_method = 'link' and apply_url is not null)
    or (apply_method = 'email' and apply_email is not null)
  )
);
create index opportunities_status_idx on public.opportunities (status, published_at desc);

create or replace function public.opp_before_write()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  if new.status = 'publicada' and (tg_op = 'INSERT' or old.status is distinct from 'publicada') then
    new.published_at := coalesce(new.published_at, now());
  end if;
  if tg_op = 'INSERT' then new.views := 0;
  else
    -- o contador só muda pela função register_view
    if current_user in ('anon', 'authenticated') then new.views := old.views; end if;
  end if;
  return new;
end $$;
create trigger opportunities_write before insert or update on public.opportunities
  for each row execute function public.opp_before_write();

alter table public.opportunities enable row level security;

create policy "vagas: público vê publicadas" on public.opportunities for select to anon, authenticated
  using (status = 'publicada' or (select public.is_admin()));
create policy "vagas: admin insere" on public.opportunities for insert to authenticated
  with check ((select public.is_admin()));
create policy "vagas: admin atualiza" on public.opportunities for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "vagas: admin remove" on public.opportunities for delete to authenticated
  using ((select public.is_admin()));

-- Visualizações (deduplicadas por visitante/dia) para o indicador do MVP
create table public.opportunity_views (
  opportunity_id uuid not null references public.opportunities (id) on delete cascade,
  visitor uuid not null,
  day date not null default current_date,
  primary key (opportunity_id, visitor, day)
);
alter table public.opportunity_views enable row level security;
-- sem políticas: acesso apenas via função abaixo

create or replace function public.register_view(p_opportunity uuid, p_visitor uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare inserted int;
begin
  if not exists (select 1 from public.opportunities where id = p_opportunity and status = 'publicada') then
    return;
  end if;
  insert into public.opportunity_views (opportunity_id, visitor)
  values (p_opportunity, p_visitor) on conflict do nothing;
  get diagnostics inserted = row_count;
  if inserted > 0 then
    update public.opportunities set views = views + 1 where id = p_opportunity;
  end if;
end $$;
revoke all on function public.register_view(uuid, uuid) from public;
grant execute on function public.register_view(uuid, uuid) to anon, authenticated;

-- ───────────────────────── Candidaturas ─────────────────────────
create table public.applications (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null references public.opportunities (id) on delete cascade,
  candidate_id uuid not null references public.profiles (id) on delete cascade,
  message text not null default '' check (char_length(message) <= 1000),
  status public.app_status not null default 'enviada',
  admin_note text not null default '' check (char_length(admin_note) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (opportunity_id, candidate_id)
);
create index applications_candidate_idx on public.applications (candidate_id, created_at desc);
create trigger applications_touch before update on public.applications
  for each row execute function public.touch_updated_at();

alter table public.applications enable row level security;
-- Candidato lê as próprias (sem nota interna: a nota fica numa view só do admin — ver função abaixo);
-- inserção e cancelamento somente pelas funções; admin lê e atualiza tudo.
create policy "candidaturas: admin lê" on public.applications for select to authenticated
  using ((select public.is_admin()));
create policy "candidaturas: admin atualiza" on public.applications for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "candidaturas: admin remove" on public.applications for delete to authenticated
  using ((select public.is_admin()));

create or replace function public.apply_to_opportunity(p_opportunity uuid, p_message text default '')
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  me public.profiles;
  opp public.opportunities;
  new_id uuid;
begin
  if (select auth.uid()) is null then raise exception 'Faça login para se candidatar'; end if;
  select * into me from public.profiles where id = (select auth.uid());
  if not found or me.account_status <> 'ativo' then raise exception 'Conta indisponível'; end if;
  if not public.profile_completed(me) then raise exception 'Complete seu perfil antes de se candidatar'; end if;
  select * into opp from public.opportunities where id = p_opportunity;
  if not found or opp.status <> 'publicada' then raise exception 'Vaga indisponível'; end if;
  if opp.deadline is not null and opp.deadline < (now() at time zone 'America/Sao_Paulo')::date then
    raise exception 'O prazo desta vaga terminou';
  end if;
  if (select count(*) from public.applications
      where candidate_id = me.id and created_at > now() - interval '1 day') >= 20 then
    raise exception 'Limite diário de candidaturas atingido';
  end if;
  insert into public.applications (opportunity_id, candidate_id, message)
  values (p_opportunity, me.id, left(coalesce(p_message, ''), 1000))
  on conflict (opportunity_id, candidate_id) do update
    set status = 'enviada', message = excluded.message, created_at = now()
    where public.applications.status = 'cancelada'
  returning id into new_id;
  if new_id is null then raise exception 'Você já manifestou interesse nesta vaga'; end if;
  return new_id;
end $$;
revoke all on function public.apply_to_opportunity(uuid, text) from public;
grant execute on function public.apply_to_opportunity(uuid, text) to authenticated;

create or replace function public.cancel_application(p_application uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.applications set status = 'cancelada'
  where id = p_application and candidate_id = (select auth.uid())
    and status in ('enviada', 'encaminhada', 'em_analise');
  if not found then raise exception 'Não foi possível cancelar'; end if;
end $$;
revoke all on function public.cancel_application(uuid) from public;
grant execute on function public.cancel_application(uuid) to authenticated;

create or replace function public.my_applications()
returns table (
  id uuid, opportunity_id uuid, status public.app_status, message text, created_at timestamptz, updated_at timestamptz,
  title text, company text, area text, type public.opp_type, modality public.opp_modality, city text, state text,
  opp_status public.opp_status, deadline date
) language sql stable security definer set search_path = '' as $$
  select a.id, a.opportunity_id, a.status, a.message, a.created_at, a.updated_at,
         o.title, o.company, o.area, o.type, o.modality, o.city, o.state, o.status, o.deadline
  from public.applications a join public.opportunities o on o.id = a.opportunity_id
  where a.candidate_id = (select auth.uid())
  order by a.created_at desc
$$;
revoke all on function public.my_applications() from public;
grant execute on function public.my_applications() to authenticated;

-- ───────────────────────── Mensagens (empresas e contato) ─────────────────────────
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  kind public.message_kind not null,
  name text not null check (char_length(name) between 2 and 120),
  organization text not null default '' check (char_length(organization) <= 160),
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254),
  phone text not null default '' check (char_length(phone) <= 30),
  body text not null check (char_length(body) between 5 and 2000),
  handled boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.messages enable row level security;
create policy "mensagens: admin lê" on public.messages for select to authenticated using ((select public.is_admin()));
create policy "mensagens: admin atualiza" on public.messages for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "mensagens: admin remove" on public.messages for delete to authenticated using ((select public.is_admin()));

create or replace function public.send_message(
  p_kind public.message_kind, p_name text, p_organization text, p_email text, p_phone text, p_body text
) returns void language plpgsql security definer set search_path = '' as $$
begin
  -- proteção simples contra abuso: no máximo 30 mensagens por hora no total e 3 por e-mail por dia
  if (select count(*) from public.messages where created_at > now() - interval '1 hour') >= 30 then
    raise exception 'Muitas mensagens no momento. Tente novamente mais tarde.';
  end if;
  if (select count(*) from public.messages where lower(email) = lower(trim(p_email))
      and created_at > now() - interval '1 day') >= 3 then
    raise exception 'Você já enviou mensagens hoje. Responderemos em breve.';
  end if;
  insert into public.messages (kind, name, organization, email, phone, body)
  values (p_kind, trim(p_name), trim(coalesce(p_organization, '')), lower(trim(p_email)),
          trim(coalesce(p_phone, '')), trim(p_body));
end $$;
revoke all on function public.send_message(public.message_kind, text, text, text, text, text) from public;
grant execute on function public.send_message(public.message_kind, text, text, text, text, text) to anon, authenticated;

-- ───────────────────────── Feedback (indicadores do MVP) ─────────────────────────
create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  found_relevant boolean,
  rating int check (rating between 1 and 5),
  comment text not null default '' check (char_length(comment) <= 1000),
  created_at timestamptz not null default now()
);
alter table public.feedback enable row level security;
create policy "feedback: admin lê" on public.feedback for select to authenticated using ((select public.is_admin()));
create policy "feedback: admin remove" on public.feedback for delete to authenticated using ((select public.is_admin()));

create or replace function public.send_feedback(p_found boolean, p_rating int, p_comment text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'Faça login para enviar sua opinião'; end if;
  if (select count(*) from public.feedback where user_id = (select auth.uid())
      and created_at > now() - interval '1 day') >= 3 then
    raise exception 'Obrigado! Você já enviou sua opinião hoje.';
  end if;
  insert into public.feedback (user_id, found_relevant, rating, comment)
  values ((select auth.uid()), p_found, p_rating, left(coalesce(p_comment, ''), 1000));
end $$;
revoke all on function public.send_feedback(boolean, int, text) from public;
grant execute on function public.send_feedback(boolean, int, text) to authenticated;

-- ───────────────────────── Números públicos (sem dados pessoais) ─────────────────────────
create or replace function public.public_stats()
returns json language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'vagas', (select count(*) from public.opportunities where status = 'publicada'
              and (deadline is null or deadline >= (now() at time zone 'America/Sao_Paulo')::date)),
    'empresas', (select count(distinct lower(company)) from public.opportunities where status = 'publicada'),
    'areas', (select count(distinct area) from public.opportunities where status = 'publicada')
  )
$$;
revoke all on function public.public_stats() from public;
grant execute on function public.public_stats() to anon, authenticated;

-- ───────────────────────── Indicadores para a administração ─────────────────────────
create or replace function public.admin_metrics()
returns json language plpgsql stable security definer set search_path = '' as $$
declare r json;
begin
  if not public.is_admin() then raise exception 'Acesso restrito'; end if;
  select json_build_object(
    'candidatos', (select count(*) from public.profiles where role = 'candidato'),
    'perfis_completos', (select count(*) from public.profiles p where p.role = 'candidato' and public.profile_completed(p)),
    'vagas_publicadas', (select count(*) from public.opportunities where status = 'publicada'),
    'vagas_total', (select count(*) from public.opportunities),
    'visualizacoes', (select coalesce(sum(views), 0) from public.opportunities),
    'candidaturas', (select count(*) from public.applications where status <> 'cancelada'),
    'candidatos_com_candidatura', (select count(distinct candidate_id) from public.applications where status <> 'cancelada'),
    'feedback_total', (select count(*) from public.feedback where found_relevant is not null),
    'feedback_relevante', (select count(*) from public.feedback where found_relevant),
    'nota_media', (select round(avg(rating)::numeric, 1) from public.feedback where rating is not null),
    'mensagens_pendentes', (select count(*) from public.messages where not handled),
    'empresas_interessadas', (select count(*) from public.messages where kind = 'empresa'),
    'serie', (
      select coalesce(json_agg(json_build_object('dia', d::date, 'cadastros', c, 'candidaturas', a) order by d), '[]'::json)
      from (
        select d,
          (select count(*) from public.profiles where role = 'candidato' and created_at::date = d::date) c,
          (select count(*) from public.applications where created_at::date = d::date) a
        from generate_series(current_date - 29, current_date, interval '1 day') d
      ) s
    ),
    'por_area', (
      select coalesce(json_agg(json_build_object('area', area, 'vagas', n, 'candidaturas', ap) order by n desc), '[]'::json)
      from (
        select o.area, count(distinct o.id) n,
               count(a.id) filter (where a.status <> 'cancelada') ap
        from public.opportunities o left join public.applications a on a.opportunity_id = o.id
        group by o.area
      ) t
    )
  ) into r;
  return r;
end $$;
revoke all on function public.admin_metrics() from public;
grant execute on function public.admin_metrics() to authenticated;

-- ───────────────────────── Exclusão da própria conta (LGPD) ─────────────────────────
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'Não autenticado'; end if;
  -- o arquivo de currículo é removido pelo próprio app via Storage API antes desta chamada
  delete from auth.users where id = uid;
end $$;
revoke all on function public.delete_my_account() from public;
grant execute on function public.delete_my_account() to authenticated;

-- ───────────────────────── Privilégios de tabela ─────────────────────────
revoke all on all tables in schema public from anon;
grant select on public.opportunities to anon;
grant select, update on public.profiles to authenticated;
grant select on public.opportunities to authenticated;
grant insert, update, delete on public.opportunities to authenticated;
grant select, update, delete on public.applications to authenticated;
grant select, update, delete on public.messages to authenticated;
grant select, delete on public.feedback to authenticated;
revoke insert, delete on public.profiles from authenticated;
revoke all on public.opportunity_views from anon, authenticated;

-- O Supabase concede privilégios amplos por padrão a anon/authenticated; fechamos o que não é usado.
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;
revoke execute on function public.apply_to_opportunity(uuid, text) from anon;
revoke execute on function public.cancel_application(uuid) from anon;
revoke execute on function public.my_applications() from anon;
revoke execute on function public.send_feedback(boolean, int, text) from anon;
revoke execute on function public.admin_metrics() from anon;
revoke execute on function public.delete_my_account() from anon;
revoke execute on function public.handle_new_user() from anon, authenticated;
revoke execute on function public.handle_user_email_change() from anon, authenticated;
revoke execute on function public.protect_profile_columns() from anon, authenticated;
revoke execute on function public.opp_before_write() from anon, authenticated;
revoke execute on function public.touch_updated_at() from anon, authenticated;
