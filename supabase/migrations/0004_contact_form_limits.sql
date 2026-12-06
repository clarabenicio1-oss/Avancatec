-- Teste de carga: com 50 empresas enviando ao mesmo tempo, o teto global de 30/h barrou 20 empresas reais
-- e permitia que qualquer pessoa travasse o formulário para todos. Limite agora é por remetente (3/dia),
-- com teto geral alto (300/h) só contra robôs em massa.
create index if not exists messages_created_idx on public.messages (created_at desc);
create index if not exists messages_email_idx on public.messages (lower(email), created_at desc);

create or replace function public.send_message(
  p_kind public.message_kind, p_name text, p_organization text, p_email text, p_phone text, p_body text
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.messages where lower(email) = lower(trim(p_email))
      and created_at > now() - interval '1 day') >= 3 then
    raise exception 'Você já enviou mensagens hoje. Responderemos em breve.';
  end if;
  if (select count(*) from public.messages where created_at > now() - interval '1 hour') >= 300 then
    raise exception 'Muitas mensagens no momento. Tente novamente em alguns minutos.';
  end if;
  insert into public.messages (kind, name, organization, email, phone, body)
  values (p_kind, trim(p_name), trim(coalesce(p_organization, '')), lower(trim(p_email)),
          trim(coalesce(p_phone, '')), trim(p_body));
end $$;
revoke all on function public.send_message(public.message_kind, text, text, text, text, text) from public;
grant execute on function public.send_message(public.message_kind, text, text, text, text, text) to anon, authenticated;
