-- ============================================================
-- MODO DEMONSTRAÇÃO ("Ver o app por dentro" na landing)
-- ============================================================
-- Uma conta fictícia, com dados de exemplo, em que o visitante entra sem
-- login. A conta é SOMENTE LEITURA no banco: políticas RESTRICTIVE barram
-- qualquer insert/update/delete dela em todas as tabelas e no storage.
-- O app também intercepta as gravações e mostra o convite pra criar conta,
-- mas a garantia de verdade é esta aqui.
--
-- A senha fica pública no bundle do app (é só uma conta de vitrine).
-- Por isso um job do pg_cron restaura senha/e-mail e recria os dados todo
-- dia, com datas relativas a hoje (agenda e cobranças sempre "atuais").

create or replace function public.demo_user_id()
returns uuid language sql immutable as $$
  select '00000000-0000-4000-a000-00000000de30'::uuid
$$;

create or replace function public.eh_demo()
returns boolean language sql stable as $$
  select auth.uid() is not null and auth.uid() = public.demo_user_id()
$$;

-- Bloqueio de escrita: RESTRICTIVE soma (AND) com as políticas existentes.
do $$
declare t text;
begin
  -- só nas tabelas que já têm RLS (as demais nem são acessíveis pelo app)
  for t in select tablename from pg_tables where schemaname = 'public' and rowsecurity loop
    execute format('drop policy if exists demo_sem_insert on public.%I', t);
    execute format('drop policy if exists demo_sem_update on public.%I', t);
    execute format('drop policy if exists demo_sem_delete on public.%I', t);
    execute format('create policy demo_sem_insert on public.%I as restrictive for insert with check (not public.eh_demo())', t);
    execute format('create policy demo_sem_update on public.%I as restrictive for update using (not public.eh_demo())', t);
    execute format('create policy demo_sem_delete on public.%I as restrictive for delete using (not public.eh_demo())', t);
  end loop;
end $$;

drop policy if exists demo_sem_insert on storage.objects;
drop policy if exists demo_sem_update on storage.objects;
drop policy if exists demo_sem_delete on storage.objects;
create policy demo_sem_insert on storage.objects as restrictive for insert with check (not public.eh_demo());
create policy demo_sem_update on storage.objects as restrictive for update using (not public.eh_demo());
create policy demo_sem_delete on storage.objects as restrictive for delete using (not public.eh_demo());

-- RPC security definer passa por cima do RLS: barra a conta demo aqui também
-- (senão os visitantes receberiam push dos agendamentos fictícios).
create or replace function public.registrar_push_subscription(p_endpoint text, p_p256dh text, p_auth text, p_user_agent text)
returns void language sql security definer set search_path to 'public' as $function$
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
  select auth.uid(), p_endpoint, p_p256dh, p_auth, p_user_agent
  where not public.eh_demo()
  on conflict (endpoint) do update
    set user_id = auth.uid(), p256dh = excluded.p256dh,
        auth = excluded.auth, user_agent = excluded.user_agent;
$function$;

-- Faturamento liberado pra conta demo (ela fica num plano "travado" só pra
-- que as edge functions de IA recusem chamadas dela — custo).
create or replace function public.has_faturamento(uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select uid = public.demo_user_id() or not (
    coalesce(p.subscribed_until, 'epoch'::timestamptz) > now()
    and p.plan_locked_at is not null
    and p.plan = 'monthly'
  )
  from public.profiles p
  where p.id = uid;
$$;

-- Recria a conta e os dados de exemplo. Só roda como dono (cron/migração).
create or replace function public.refresh_demo_data()
returns void language plpgsql security definer set search_path = public, extensions as $$
declare
  uid uuid := public.demo_user_id();
  hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  cli uuid[];
  os_id uuid;
  nomes text[] := array['Mariana Souza','Restaurante Sabor da Casa','Roberto Almeida','Clínica Sorriso Feliz','Fernanda Lima','Padaria Pão Dourado','João Pedro Santos','Academia Corpo em Forma','Patrícia Oliveira','Escritório Contábil Nunes'];
  bairros text[] := array['Moema','Pinheiros','Tatuapé','Vila Mariana','Santana','Mooca','Butantã','Lapa','Perdizes','Ipiranga'];
  ruas text[] := array['Rua das Acácias','Av. Brasil','Rua São Bento','Rua Domingos de Morais','Rua Voluntários da Pátria','Rua da Mooca','Av. Corifeu de Azevedo Marques','Rua Guaicurus','Rua Cardoso de Almeida','Rua Bom Pastor'];
  origens text[] := array['Indicação','Instagram','Indicação','Google','Indicação','Panfleto','Indicação','Instagram','Indicação','Google'];
  i int;
begin
  -- conta de autenticação
  if not exists (select 1 from auth.users where id = uid) then
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change, email_change_token_current, phone_change, phone_change_token, reauthentication_token)
    values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', 'demo@climaproapp.com.br',
      extensions.crypt('climapro-demo-2026', extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}', '{"nome":"Carlos Mendes"}', now(), now(),
      '', '', '', '', '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), uid, uid::text,
      jsonb_build_object('sub', uid::text, 'email', 'demo@climaproapp.com.br', 'email_verified', true),
      'email', now(), now(), now());
  else
    -- desfaz qualquer troca de senha/e-mail feita por visitante
    update auth.users set email = 'demo@climaproapp.com.br',
      encrypted_password = extensions.crypt('climapro-demo-2026', extensions.gen_salt('bf')),
      email_change = '', email_change_token_new = '', email_change_token_current = '',
      phone = null, phone_change = '', phone_change_token = '', banned_until = null
    where id = uid;
    delete from auth.mfa_factors where user_id = uid;
  end if;

  update public.profiles set
    nome = 'Carlos Mendes', empresa = 'Mendes Climatização', telefone = '(11) 90000-0000',
    email = 'demo@climaproapp.com.br', avatar_url = null, cover_url = null, assinatura_url = null,
    cpf_cnpj = null, plan = 'monthly', plan_locked_at = now(), subscribed_until = now() + interval '20 years',
    trial_starts_at = now(), is_admin = false, auto_renew = false, notif_resumo_diario = false
  where id = uid;

  -- limpa os dados de exemplo
  delete from public.lembretes_manutencao where tecnico_id = uid;
  delete from public.receitas where tecnico_id = uid;
  delete from public.gastos where tecnico_id = uid;
  delete from public.ordens_fotos where tecnico_id = uid;
  delete from public.atendimento_eventos where tecnico_id = uid;
  delete from public.ai_messages where tecnico_id = uid;
  delete from public.ai_conversations where tecnico_id = uid;
  delete from public.laudos where tecnico_id = uid;
  delete from public.pmoc_planos where tecnico_id = uid;
  delete from public.ordens_servico where tecnico_id = uid;
  delete from public.clientes where tecnico_id = uid;
  delete from public.depoimentos where user_id = uid;
  delete from public.push_subscriptions where user_id = uid;

  -- clientes
  cli := array[]::uuid[];
  for i in 1..array_length(nomes, 1) loop
    insert into public.clientes (tecnico_id, nome, telefone, rua, numero, bairro, cidade, estado, cep, endereco, origem, created_at)
    values (uid, nomes[i], format('(11) 9%s-%s', 8100 + i * 37, 1000 + i * 211),
      ruas[i], (100 + i * 13)::text, bairros[i], 'São Paulo', 'SP', format('0%s-000', 4000 + i * 51),
      format('%s, %s - %s, São Paulo/SP', ruas[i], 100 + i * 13, bairros[i]), origens[i],
      now() - ((70 - i * 5) || ' days')::interval)
    returning id into os_id;
    cli := cli || os_id;
  end loop;

  -- ordens de serviço: (cliente, status, tipo, dias relativos, hora, itens, pagamentos, garantia)
  insert into public.ordens_servico (tecnico_id, cliente_id, numero, status, tipo_servico, descricao, itens, valor,
    data_agendamento, hora_agendamento, data_conclusao, forma_pagamento, pagamentos, data_pagamento_pendente,
    garantia_valor, garantia_unidade, garantia_vencimento,
    equipamento_tipo, equipamento_marca, equipamento_capacidade, equipamento_fluido, created_at)
  values
  -- concluídas e pagas (passado)
  (uid, cli[1], 101, 'concluido', 'Limpeza', 'Higienização completa do split da sala.',
    '[{"descricao":"Higienização split 12.000 BTUs","valor":"220","quantidade":1}]', 220,
    hoje - 52, '09:00', hoje - 52, 'pix', jsonb_build_array(jsonb_build_object('data', hoje - 52, 'forma', 'pix', 'valor', 220)), null,
    3, 'meses', hoje - 52 + 90, 'Split Hi-Wall', 'LG', '12.000 BTUs', 'R-410A', now() - interval '53 days'),
  (uid, cli[2], 102, 'concluido', 'Manutenção preventiva', 'Preventiva nos 3 aparelhos do salão e cozinha.',
    '[{"descricao":"Manutenção preventiva split 18.000 BTUs","valor":"280","quantidade":2},{"descricao":"Manutenção preventiva split 24.000 BTUs","valor":"320","quantidade":1}]', 880,
    hoje - 45, '14:00', hoje - 45, 'pix', jsonb_build_array(jsonb_build_object('data', hoje - 45, 'forma', 'pix', 'valor', 880)), null,
    3, 'meses', hoje - 45 + 90, 'Split Hi-Wall', 'Samsung', '18.000 BTUs', 'R-410A', now() - interval '47 days'),
  (uid, cli[3], 103, 'concluido', 'Instalação', 'Instalação de split novo no quarto do casal.',
    '[{"descricao":"Instalação split 9.000 BTUs (até 3m de tubulação)","valor":"650","quantidade":1},{"descricao":"Suporte e material elétrico","valor":"120","quantidade":1}]', 770,
    hoje - 38, '08:30', hoje - 38, 'cartao_credito', jsonb_build_array(jsonb_build_object('data', hoje - 38, 'forma', 'cartao_credito', 'valor', 770)), null,
    1, 'anos', hoje - 38 + 365, 'Split Inverter', 'Daikin', '9.000 BTUs', 'R-32', now() - interval '40 days'),
  (uid, cli[4], 104, 'concluido', 'Manutenção corretiva', 'Aparelho do consultório 2 não gelava. Troca de capacitor e recarga.',
    '[{"descricao":"Diagnóstico técnico","valor":"120","quantidade":1},{"descricao":"Capacitor 35+5 µF","valor":"90","quantidade":1},{"descricao":"Recarga de gás R-410A","valor":"350","quantidade":1}]', 560,
    hoje - 30, '10:00', hoje - 30, 'pix', jsonb_build_array(jsonb_build_object('data', hoje - 30, 'forma', 'pix', 'valor', 560)), null,
    90, 'dias', hoje - 30 + 90, 'Split Hi-Wall', 'Midea', '12.000 BTUs', 'R-410A', now() - interval '31 days'),
  (uid, cli[5], 105, 'concluido', 'Limpeza', 'Higienização de 2 splits (sala e quarto).',
    '[{"descricao":"Higienização split até 12.000 BTUs","valor":"200","quantidade":2}]', 400,
    hoje - 2, '15:00', hoje - 2, 'dinheiro', jsonb_build_array(jsonb_build_object('data', hoje - 2, 'forma', 'dinheiro', 'valor', 400)), null,
    3, 'meses', hoje - 2 + 90, 'Split Hi-Wall', 'Gree', '12.000 BTUs', 'R-410A', now() - interval '22 days'),
  (uid, cli[8], 106, 'concluido', 'Manutenção preventiva', 'Preventiva mensal — contrato academia (4 aparelhos).',
    '[{"descricao":"Preventiva split piso-teto 36.000 BTUs","valor":"350","quantidade":4}]', 1400,
    hoje - 6, '07:30', hoje - 6, 'pix', jsonb_build_array(jsonb_build_object('data', hoje - 6, 'forma', 'pix', 'valor', 1400)), null,
    1, 'meses', hoje - 6 + 30, 'Piso-Teto', 'Carrier', '36.000 BTUs', 'R-410A', now() - interval '16 days'),
  -- concluída com saldo pendente (cobrança)
  (uid, cli[6], 107, 'concluido', 'Instalação', 'Instalação de 2 splits na área de produção.',
    '[{"descricao":"Instalação split 24.000 BTUs","valor":"850","quantidade":2},{"descricao":"Tubulação extra (por metro)","valor":"90","quantidade":4}]', 2060,
    hoje - 5, '08:00', hoje - 5, 'pix', jsonb_build_array(jsonb_build_object('data', hoje - 5, 'forma', 'pix', 'valor', 1000)), hoje + 5,
    1, 'anos', hoje - 5 + 365, 'Split Hi-Wall', 'Elgin', '24.000 BTUs', 'R-410A', now() - interval '11 days'),
  (uid, cli[7], 108, 'concluido', 'Recarga de gás', 'Recarga completa e teste de vazamento.',
    '[{"descricao":"Recarga de gás R-22","valor":"380","quantidade":1}]', 380,
    hoje - 4, '16:00', hoje - 4, null, '[]', hoje + 2,
    90, 'dias', hoje - 4 + 90, 'Janela', 'Consul', '10.000 BTUs', 'R-22', now() - interval '5 days'),
  -- em andamento / aprovadas (agenda de hoje e próximos dias)
  (uid, cli[9], 109, 'em_andamento', 'Manutenção corretiva', 'Aparelho pingando água na sala. Verificar dreno e bandeja.',
    '[{"descricao":"Desentupimento de dreno","valor":"150","quantidade":1},{"descricao":"Higienização split 12.000 BTUs","valor":"200","quantidade":1}]', 350,
    hoje, '09:30', null, null, '[]', null, null, null, null, 'Split Hi-Wall', 'Philco', '12.000 BTUs', 'R-410A', now() - interval '2 days'),
  (uid, cli[10], 110, 'aprovado', 'Manutenção preventiva', 'Preventiva nos 5 aparelhos do escritório.',
    '[{"descricao":"Manutenção preventiva split até 18.000 BTUs","valor":"250","quantidade":5}]', 1250,
    hoje, '14:00', null, null, '[]', null, null, null, null, 'Split Hi-Wall', 'Fujitsu', '18.000 BTUs', 'R-410A', now() - interval '3 days'),
  (uid, cli[1], 111, 'aprovado', 'Instalação', 'Instalação de split no escritório de casa.',
    '[{"descricao":"Instalação split 12.000 BTUs","valor":"700","quantidade":1}]', 700,
    hoje + 1, '08:00', null, null, '[]', null, null, null, null, 'Split Inverter', 'LG', '12.000 BTUs', 'R-32', now() - interval '1 day'),
  (uid, cli[4], 112, 'aprovado', 'Limpeza', 'Higienização dos 4 consultórios.',
    '[{"descricao":"Higienização split até 12.000 BTUs","valor":"190","quantidade":4}]', 760,
    hoje + 2, '13:30', null, null, '[]', null, null, null, null, 'Split Hi-Wall', 'Midea', '12.000 BTUs', 'R-410A', now() - interval '1 day'),
  -- orçamentos aguardando resposta
  (uid, cli[2], 113, 'orcamento', 'Instalação', 'Orçamento para climatizar o novo salão (2 aparelhos).',
    '[{"descricao":"Split piso-teto 36.000 BTUs (equipamento)","valor":"6200","quantidade":2},{"descricao":"Instalação piso-teto","valor":"1100","quantidade":2}]', 14600,
    hoje + 6, '09:00', null, null, '[]', null, null, null, null, 'Piso-Teto', 'Carrier', '36.000 BTUs', 'R-410A', now() - interval '6 hours'),
  (uid, cli[5], 114, 'orcamento', 'Manutenção corretiva', 'Aparelho do quarto fazendo barulho na condensadora.',
    '[{"descricao":"Diagnóstico técnico","valor":"120","quantidade":1},{"descricao":"Troca do motor ventilador (estimado)","valor":"480","quantidade":1}]', 600,
    null, null, null, null, '[]', null, null, null, null, 'Split Hi-Wall', 'Gree', '9.000 BTUs', 'R-410A', now() - interval '1 day'),
  (uid, cli[3], 115, 'orcamento', 'Limpeza', 'Higienização dos 3 aparelhos da casa.',
    '[{"descricao":"Higienização split até 12.000 BTUs","valor":"200","quantidade":3}]', 600,
    null, null, null, null, '[]', null, null, null, null, 'Split Hi-Wall', 'Daikin', '9.000 BTUs', 'R-32', now() - interval '3 hours'),
  -- cancelada
  (uid, cli[7], 116, 'cancelado', 'Instalação', 'Cliente desistiu da instalação.',
    '[{"descricao":"Instalação split 9.000 BTUs","valor":"600","quantidade":1}]', 600,
    hoje - 25, '10:00', null, null, '[]', null, null, null, null, null, null, null, null, now() - interval '27 days');

  -- receitas das OS pagas (alimenta o financeiro)
  insert into public.receitas (tecnico_id, data, descricao, valor, ordem_id)
  select uid, (p->>'data')::date, format('OS #%s', o.numero), (p->>'valor')::numeric, o.id
  from public.ordens_servico o, jsonb_array_elements(o.pagamentos) p
  where o.tecnico_id = uid;

  insert into public.gastos (tecnico_id, data, categoria, descricao, valor) values
    (uid, hoje - 50, 'Material/Peças', 'Tubulação de cobre e isolamento', 420),
    (uid, hoje - 40, 'Combustível', 'Abastecimento', 250),
    (uid, hoje - 31, 'Material/Peças', 'Capacitores e gás R-410A', 380),
    (uid, hoje - 20, 'Combustível', 'Abastecimento', 260),
    (uid, hoje - 12, 'Alimentação', 'Almoço durante atendimentos', 95),
    (uid, hoje - 6,  'Material/Peças', 'Suportes e material elétrico', 310),
    (uid, hoje - 2,  'Combustível', 'Abastecimento', 240);

  -- lembretes de manutenção (vencidos e próximos)
  insert into public.lembretes_manutencao (tecnico_id, cliente_id, ordem_id, tipo_servico, data_prevista, intervalo_meses, status)
  select uid, o.cliente_id, o.id, 'Limpeza', d, 6, 'pendente'
  from (values (101, hoje - 3), (105, hoje + 4), (102, hoje + 12), (103, hoje + 40), (104, hoje - 1)) v(num, d)
  join public.ordens_servico o on o.tecnico_id = uid and o.numero = v.num;
end;
$$;

revoke all on function public.refresh_demo_data() from public, anon, authenticated;

select public.refresh_demo_data();

-- todo dia às 06:17 UTC (03:17 em Brasília) recria os dados e restaura a conta
select cron.unschedule(jobid) from cron.job where jobname = 'refresh-demo-data';
select cron.schedule('refresh-demo-data', '17 6 * * *', $$select public.refresh_demo_data()$$);

-- A cada 5 min desfaz troca de senha/e-mail/telefone/MFA da conta demo
-- (o supabase-js deixa qualquer usuário logado chamar auth.updateUser).
create or replace function public.reset_demo_login()
returns void language plpgsql security definer set search_path = public, extensions as $$
begin
  update auth.users set email = 'demo@climaproapp.com.br',
    encrypted_password = extensions.crypt('climapro-demo-2026', extensions.gen_salt('bf')),
    email_change = '', email_change_token_new = '', email_change_token_current = '',
    phone = null, phone_change = '', banned_until = null
  where id = public.demo_user_id()
    and (email <> 'demo@climaproapp.com.br'
      or encrypted_password <> extensions.crypt('climapro-demo-2026', encrypted_password)
      or coalesce(email_change, '') <> '' or phone is not null);
  delete from auth.mfa_factors where user_id = public.demo_user_id();
end;
$$;
revoke all on function public.reset_demo_login() from public, anon, authenticated;
select cron.unschedule(jobid) from cron.job where jobname = 'reset-demo-login';
select cron.schedule('reset-demo-login', '*/5 * * * *', $$select public.reset_demo_login()$$);
