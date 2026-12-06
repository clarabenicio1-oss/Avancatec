# AvançaTEC — MVP

Plataforma que aproxima estudantes e egressos de cursos técnicos de vagas de **estágio, jovem aprendiz e primeiro emprego**.
O diferencial é dar visibilidade a **projetos e competências do curso**, com a compatibilidade entre o perfil e cada vaga.

## Stack
- React 19 + TypeScript + Vite (SPA, responsiva, instalável como app no celular)
- Supabase (Postgres + Auth + Storage) com **RLS em todas as tabelas**
- Hospedagem estática (Vercel ou Netlify): `vercel.json` / `public/_headers` já trazem CSP e cabeçalhos de segurança

## Telas (escopo)
1. Início/apresentação (`/`)
2. Cadastro e acesso (`/cadastro`, `/entrar`, `/recuperar-senha`)
3. Perfil do candidato (`/perfil`, currículo básico imprimível em `/perfil/curriculo`)
4. Oportunidades e filtros (`/vagas`)
5. Detalhes da vaga e candidatura (`/vagas/:id`, acompanhamento em `/candidaturas`)
6. Área administrativa (`/admin`): indicadores do MVP, vagas, candidaturas, candidatos e mensagens

Extras: página para empresas divulgarem vagas (`/empresas`), sobre/contato (`/sobre`) e privacidade/LGPD (`/privacidade`).

## Rodar localmente
```bash
cp .env.example .env.local   # preencha URL e chave publicável do Supabase
npm install
npm run dev
```

## Banco de dados
As migrações estão em `supabase/migrations/` e devem ser aplicadas em ordem.

- **Promover um administrador:** a pessoa cria a conta normalmente em `/cadastro`. Depois, no SQL Editor do Supabase:
  ```sql
  update public.profiles set role = 'admin' where email = 'email@da-equipe';
  ```
  Não existe tela para virar administrador. Um usuário comum não consegue alterar o próprio papel, porque há uma trava no banco.

## Configuração obrigatória no Supabase (Authentication)
- **URL Configuration → Site URL:** a URL de produção (ex.: `https://avancatec.vercel.app`).
- **Redirect URLs:** `https://SEU-DOMINIO/**`. Sem isso, os links de confirmação e de recuperação de senha não funcionam.
- **E-mail:** o envio padrão do Supabase permite poucos e-mails por hora. Para os testes com usuários, escolha uma das opções:
  - configure um SMTP próprio (ex.: Resend), ou
  - desative "Confirm email" em Providers → Email.

## Variáveis de ambiente (hospedagem)
| Nome | Valor |
| --- | --- |
| `VITE_SUPABASE_URL` | URL do projeto Supabase |
| `VITE_SUPABASE_ANON_KEY` | chave **publicável** (anon). Nunca use a service_role no front-end. |
