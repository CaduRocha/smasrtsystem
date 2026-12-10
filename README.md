# SmartSummit 2027 · Site + Backoffice

Monorepo com **duas aplicações Next.js 15** (App Router, React 19, TypeScript), cada uma no seu endereço, um pacote de código compartilhado e o banco Supabase.

| App | Pasta | Endereço de produção | Local |
|---|---|---|---|
| Site público | `apps/site` | `https://smartsummit.com.br` (domínio principal) | http://localhost:3000 |
| Backoffice (+ formulário público `/seja-palestrante`) | `apps/admin` | `https://admin.smartsummit.com.br` | http://localhost:3001 |
| Código compartilhado | `packages/shared` | (não é publicado sozinho) | — |
| Banco, Auth e arquivos | `supabase/` | projeto Supabase `smartsummit` | `npx supabase start` (opcional) |

> **Ordem sugerida:** [instalar no seu computador](#instalação-passo-a-passo) → [configurar o Git](#repositório-git-configurar-pela-primeira-vez) → [criar o banco](#parte-1-criar-o-banco-uma-vez) → [testar no localhost com o banco real](#fase-1-localhost-com-o-banco-real) → depois: [online sem domínio](#fase-2-online-sem-domínio-depois) → [domínio oficial](#fase-3-domínio-oficial-depois).
>
> Sem as variáveis do Supabase os apps rodam com os dados de exemplo em memória (1 amostra de cada funcionalidade). Com elas, usam o Supabase: mesmas telas, nada muda no código.

## Índice

- [Instalação passo a passo](#instalação-passo-a-passo)
  - [Passo 1. Instale o Node.js (uma vez por computador)](#passo-1-instale-o-nodejs-uma-vez-por-computador)
  - [Passo 2. Pegue o código](#passo-2-pegue-o-código)
  - [Passo 3. Abra o terminal na pasta do projeto](#passo-3-abra-o-terminal-na-pasta-do-projeto)
  - [Passo 4. Instale as dependências](#passo-4-instale-as-dependências)
  - [Passo 5. Modo 1: demonstração](#passo-5-modo-1-demonstração)
  - [Passo 6. Modo 2: conectado ao banco real (quando precisar)](#passo-6-modo-2-conectado-ao-banco-real-quando-precisar)
  - [Passo 7. Modo 3: banco local com Docker (opcional)](#passo-7-modo-3-banco-local-com-docker-opcional)
  - [Problemas comuns](#problemas-comuns)
  - [Comandos úteis](#comandos-úteis)
- [Repositório Git: configurar pela primeira vez](#repositório-git-configurar-pela-primeira-vez)
  - [Git 1. Instale o Git](#git-1-instale-o-git)
  - [Git 2. Diga ao Git quem você é (uma vez por computador)](#git-2-diga-ao-git-quem-você-é-uma-vez-por-computador)
  - [Git 3. Crie o repositório vazio no GitHub](#git-3-crie-o-repositório-vazio-no-github)
  - [Git 4. Envie o projeto pela primeira vez](#git-4-envie-o-projeto-pela-primeira-vez)
  - [Git 5. Rotina do dia a dia](#git-5-rotina-do-dia-a-dia)
  - [Git 6. Colegas: baixar o projeto pela primeira vez](#git-6-colegas-baixar-o-projeto-pela-primeira-vez)
- [Banco de dados no Supabase](#banco-de-dados-no-supabase)
  - [Parte 1. Criar o banco (uma vez)](#parte-1-criar-o-banco-uma-vez)
  - [Parte 2. Mudanças no banco](#parte-2-mudanças-no-banco)
  - [Anexo: ambiente de homologação (opcional)](#anexo-ambiente-de-homologação-opcional)
- [Plano de ambientes por fase](#plano-de-ambientes-por-fase)
  - [Fase 1. Localhost com o banco real](#fase-1-localhost-com-o-banco-real)
  - [Fase 2. Online, sem domínio (depois)](#fase-2-online-sem-domínio-depois)
  - [Fase 3. Domínio oficial (depois)](#fase-3-domínio-oficial-depois)
- [Estrutura](#estrutura)
- [Fora do escopo desta fase (PRD 2.3)](#fora-do-escopo-desta-fase-prd-23)
- [Versões de página única (artefatos do protótipo)](#versões-de-página-única-artefatos-do-protótipo)
- [Lacunas do DS (montadas com tokens, a validar com o time de design)](#lacunas-do-ds-montadas-com-tokens-a-validar-com-o-time-de-design)

## Instalação passo a passo

| Modo | Quando usar | Precisa de |
|---|---|---|
| **1. Demonstração** | **No dia a dia**, para mexer e testar telas. Os dados ficam em memória e nada é gravado. | Node.js |
| **2. Conectado ao banco real** | De vez em quando, para conferir algo com os dados de verdade. Use com cuidado: o que você grava aparece no site. | Node.js + o banco criado ([Banco de dados](#banco-de-dados-no-supabase)) |
| **3. Banco local** (opcional) | Testar uma migração nova sem tocar no banco real | Node.js + Docker Desktop |

**O Docker não é obrigatório.** Ele só serve para o modo 3.

### Passo 1. Instale o Node.js (uma vez por computador)

1. Acesse https://nodejs.org e baixe a versão **LTS** (22 ou mais nova). Instale com as opções padrão.
2. Feche o terminal e abra de novo.
   - **Windows:** menu Iniciar › "PowerShell".
   - **Mac:** Spotlight (Cmd + Espaço) › "Terminal".
3. Confira a instalação:
   ```bash
   node -v    # deve mostrar v22.x (ou v20 em diante)
   npm -v     # deve mostrar 10.x ou mais
   ```

Se aparecer "comando não encontrado", reinicie o computador e tente de novo.

### Passo 2. Pegue o código

**Opção A, pelo arquivo zip:**
1. Descompacte o `smartsummit-monorepo.zip`. Ele cria a pasta `smartsummit`.
2. Coloque a pasta num lugar fácil, por exemplo `Documentos/smartsummit`.
3. Evite pastas sincronizadas (OneDrive, iCloud, Google Drive): elas deixam a instalação lenta.

**Opção B, pelo GitHub**, depois que o repositório existir (veja [Git 6](#git-6-colegas-baixar-o-projeto-pela-primeira-vez)):
```bash
git clone https://github.com/<organizacao>/smartsummit.git
```

### Passo 3. Abra o terminal na pasta do projeto

```bash
# Windows (PowerShell)
cd $HOME\Documents\smartsummit

# Mac
cd ~/Documents/smartsummit
```

Para conferir, rode `ls` (Mac) ou `dir` (Windows). A lista deve mostrar `apps`, `packages`, `supabase` e `package.json`.

Se você usa o VS Code, outra opção é *File › Open Folder* › `smartsummit` e depois *Terminal › New Terminal*. Esse terminal já abre na pasta certa.

### Passo 4. Instale as dependências

Rode uma vez agora, e de novo sempre que o `package.json` mudar:

```bash
npm install
```

- Leva de 1 a 3 minutos e cria a pasta `node_modules`.
- Avisos amarelos (`npm warn`) são normais.
- Só mensagens com `npm error` precisam de atenção. Veja [Problemas comuns](#problemas-comuns).

### Passo 5. Modo 1: demonstração

```bash
npm run dev
```

Espere aparecer `Ready` duas vezes, uma para `[site ]` e outra para `[admin]`. Depois abra no navegador:

| O quê | Endereço | Acesso |
|---|---|---|
| Site público | http://localhost:3000 | aberto |
| Backoffice | http://localhost:3001 | e-mail `ana.ribeiro@exemplo.com`, senha `smart2027` |
| Cadastro de Palestrante (público) | http://localhost:3001/seja-palestrante | aberto |

- A primeira página demora alguns segundos para compilar.
- Para parar, aperte **Ctrl + C** no terminal.

### Passo 6. Modo 2: conectado ao banco real (quando precisar)

Use só para conferir algo específico com os dados de verdade. **Tudo o que você criar, editar ou apagar aqui vale para o site publicado.**

1. Crie os arquivos de configuração a partir dos modelos:
   ```bash
   # Mac
   cp apps/site/.env.example apps/site/.env.local
   cp apps/admin/.env.example apps/admin/.env.local

   # Windows (PowerShell)
   copy apps\site\.env.example apps\site\.env.local
   copy apps\admin\.env.example apps\admin\.env.local
   ```
2. Abra os dois `.env.local` no editor e preencha com os dados do projeto `smartsummit`. Eles ficam no painel do Supabase, em *Project Settings › Data API* e *API Keys*.

   | Variável | Valor | Em qual arquivo |
   |---|---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | Project URL (`https://<id>.supabase.co`) | nos dois |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | **Publishable key** (`sb_publishable_…`) | nos dois |
   | `SUPABASE_SERVICE_ROLE_KEY` | **Secret key** (`sb_secret_…`) | **só** em `apps/admin/.env.local` |

   Em projetos mais antigos, as chaves aparecem como `anon` e `service_role`, na aba *Legacy API Keys*. Elas também funcionam.
3. Rode `npm run dev` e entre no backoffice com o seu usuário.
4. **Ao terminar, volte para o modo 1:** apague ou renomeie os dois `.env.local` e rode `npm run dev` de novo.

### Passo 7. Modo 3: banco local com Docker (opcional)

1. Instale o **Docker Desktop** (https://www.docker.com/products/docker-desktop). Abra o programa e espere ele indicar "running".
2. Na pasta do projeto:
   ```bash
   npx supabase start
   ```
   - A primeira vez leva de 5 a 10 minutos.
   - Ele cria o banco com os dados de exemplo.
   - No fim, mostra a `API URL`, a publishable key e a secret key.
3. Copie os `.env.example` para `.env.local`, como no passo 6.
   - A URL local (`http://127.0.0.1:54321`) já vem preenchida.
   - Cole as duas chaves que o comando mostrou.
4. Rode `npm run dev` e entre com `ana.ribeiro@exemplo.com`, senha `smart2027`.

Endereços e comandos úteis:
- Painel do banco: http://localhost:54323
- E-mails de teste: http://localhost:54324
- `npx supabase stop`: desliga o banco local.
- `npx supabase db reset`: recria o banco do zero.

### Problemas comuns

| Sintoma | Solução |
|---|---|
| `node` ou `npm` "não é reconhecido" | Reinstale o Node.js LTS e abra um terminal novo. |
| PowerShell: "a execução de scripts foi desabilitada" | Rode uma vez `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` e confirme com `S`. |
| `npm install` falha com erro de rede ou certificado | Rede corporativa ou proxy. Tente em outra rede ou peça à TI o proxy do npm (`npm config set proxy …`). |
| `Port 3000 is in use` (ou 3001) | Feche o outro terminal com `npm run dev` ou reinicie o computador. |
| Backoffice volta sempre para o login (modo 2 ou 3) | Confira a URL e a publishable key nos dois `.env.local`. No modo 3, confira se o `npx supabase start` está rodando. |
| Login diz "E-mail ou senha incorretos" com a senha certa | O usuário não foi confirmado ou foi criado de outro jeito. No *SQL Editor*, rode `update auth.users set email_confirmed_at = now() where email = 'seu@email';`. Se ainda falhar, apague o usuário em *Authentication › Users* e crie de novo com **Auto Confirm User** marcado. |
| Login diz "Seu e-mail ainda não tem acesso ao backoffice" | O login existe, mas não está ligado ao perfil. No *SQL Editor*, rode `update profiles p set auth_user_id = u.id, status = 'ativo' from auth.users u where lower(u.email) = lower(p.email) and p.auth_user_id is null;`. |
| Site ou backoffice: `permission denied for table ...` | Falta aplicar a migração de permissões. Rode `npx supabase db push --linked` de novo e confirme com `Y`. |
| `db push` diz `Target: local stack` e `failed to connect ... 127.0.0.1:54322` / "Make sure Docker is running" | Faltou ligar ao projeto da nuvem ou o `--linked`. Rode `npx supabase link --project-ref <Project-ID>` e depois `npx supabase db push --linked`. Não precisa de Docker. |
| `db push` pede senha e dá erro | A senha pedida é a do banco (Database password), não a da sua conta. Se perdeu, gere outra em *Project Settings › Database › Reset database password*. |
| `npx supabase start` diz que o Docker não está rodando | Abra o Docker Desktop e espere ele ficar "running". |
| Mudei o `.env.local` e nada mudou | Pare com Ctrl + C e rode `npm run dev` de novo. |
| Telas quebradas depois de atualizar o código | Rode `npm install` de novo. Se não resolver, apague `node_modules`, `apps/site/.next` e `apps/admin/.next` e instale outra vez. |

### Comandos úteis

```bash
npm run dev            # site em :3000 e backoffice em :3001
npm run dev:site       # só o site
npm run dev:admin      # só o backoffice
npm run typecheck      # confere os tipos dos dois apps
npm run build          # build de produção dos dois apps
npm run db:push        # aplica migrações novas no banco ligado
npm run db:status      # mostra quais migrações o banco já tem
npm run db:seed-sql    # gera de novo os arquivos de dados iniciais
```

## Repositório Git: configurar pela primeira vez

Faça isto uma vez, depois que o projeto rodar no seu computador. O código fica guardado no GitHub, e a Vercel publica sozinha a cada envio.

### Git 1. Instale o Git

- **Windows:** baixe em https://git-scm.com/download/win e instale com as opções padrão. Ele já vem com o login do GitHub embutido (Git Credential Manager).
- **Mac:** no Terminal, rode `git --version`. Se o Git não estiver instalado, o Mac oferece instalar as "Command Line Developer Tools". Aceite.

Para conferir, abra um terminal novo e rode:
```bash
git --version    # deve mostrar git version 2.x
```

### Git 2. Diga ao Git quem você é (uma vez por computador)

Use o mesmo e-mail da sua conta do GitHub.

```bash
git config --global user.name "Cadu Rocha"
git config --global user.email "seu.email@investsmart.com.br"
git config --global init.defaultBranch main
git config --global core.autocrlf input     # só no Mac; no Windows use: git config --global core.autocrlf true
```

### Git 3. Crie o repositório vazio no GitHub

1. Entre em https://github.com. Se ainda não tiver conta, crie uma.
2. Clique em **+ › New repository** e preencha:
   - **Owner:** a organização da InvestSmart, se existir, ou a sua conta.
   - **Repository name:** `smartsummit`
   - **Visibility:** **Private**
   - **Não marque** "Add a README", ".gitignore" nem "license". O projeto já tem esses arquivos.
3. Clique em **Create repository** e copie o endereço **HTTPS** (`https://github.com/<organizacao>/smartsummit.git`).

### Git 4. Envie o projeto pela primeira vez

Na pasta do projeto, rode um comando por vez:

```bash
git init
git status
```

**Confira a lista antes de seguir.** Ela não pode ter `node_modules`, `.next`, `spa-dist` nem nenhum `.env.local`, que guarda as suas chaves. O `.gitignore` já esconde esses itens; se algum aparecer, pare e confira se o arquivo `.gitignore` está na pasta.

```bash
git add .
git commit -m "SmartSummit 2027: primeira versão"
git branch -M main
git remote add origin https://github.com/<organizacao>/smartsummit.git
git push -u origin main
```

- No primeiro `git push`, abre uma janela para você entrar no GitHub e autorizar. Depois disso, o login fica guardado.
- No Mac, se o terminal pedir usuário e senha, a senha **não** é a do GitHub.
  - Crie um token em *GitHub › Settings › Developer settings › Personal access tokens › Fine-grained tokens*, com acesso ao repositório `smartsummit` e a permissão "Contents: Read and write".
  - Cole o token no lugar da senha.
  - Outra opção é instalar o GitHub CLI (https://cli.github.com) e rodar `gh auth login`.

Atualize a página do repositório no GitHub: os arquivos devem aparecer lá.

### Git 5. Rotina do dia a dia

```bash
git pull                      # traz o que outras pessoas enviaram

# ... edite os arquivos e teste no modo 1 (npm run dev) ...

git status                    # mostra o que mudou
git add .
git commit -m "Descreva a mudança em uma frase"
git push                      # envia; a Vercel publica em 1 a 2 minutos
```

Se a mudança incluir uma migração nova, aplique no banco **antes** do `git push`. Veja a [Parte 2](#parte-2-mudanças-no-banco).

Se uma publicação der problema, volte para a versão anterior: na Vercel, abra *Deployments*, escolha a versão anterior e clique em **⋯ › Promote to Production**.

### Git 6. Colegas: baixar o projeto pela primeira vez

```bash
git clone https://github.com/<organizacao>/smartsummit.git
cd smartsummit
npm install
npm run dev
```

**Nunca envie para o Git:**
- arquivos `.env.local`;
- chaves do Supabase;
- backups do banco (arquivos `.sql` baixados do painel), porque eles têm dados pessoais.

O `.gitignore` já bloqueia os `.env*` e os backups com nome `backup-*.sql` e `dados-*.sql`.

## Banco de dados no Supabase

Um projeto só, que serve o site e o backoffice. Nenhum passo precisa de Docker. Os comandos rodam na pasta do projeto.

### Parte 1. Criar o banco (uma vez)

**1. Conta e plano.**
1. Crie uma conta em https://supabase.com (pode entrar com o GitHub).
2. Crie uma organização em *Dashboard › New organization*, com o nome "InvestSmart".
3. Escolha o plano **Pro** (US$ 25/mês). No plano Free, o banco pausa depois de 1 semana sem uso e não tem backup.

**2. Crie o projeto.** Vá em *Dashboard › New project* e preencha:
- Project name: `smartsummit`
- Database password: clique em **Generate a password** e **guarde num gerenciador de senhas**.
- Region: **South America (São Paulo)**

Clique em **Create new project** e espere uns 2 minutos.

**3. Anote os dados do projeto.**

| O quê | Onde fica no painel |
|---|---|
| Project ID (20 letras) | *Project Settings › General* |
| Project URL | *Project Settings › Data API* |
| Publishable key e Secret key | *Project Settings › API Keys*. Se aparecer **Create new API keys**, clique para criar. |

A Secret key é como uma senha de administrador: ela só vai no backoffice.

**4. Crie as tabelas.** No terminal, na pasta do projeto. Este passo **não usa** o `.env.local`: o CLI do Supabase se conecta pelo `login` e pelo `link`.
```bash
npx supabase login                                  # abre o navegador para autorizar (uma vez)
npx supabase link --project-ref <Project-ID>        # pede a senha do banco do item 2; deve terminar com "Finished supabase link"
npx supabase db push --linked                                # cria tabelas, regras de acesso e pastas de arquivos; confirme com Y
npx supabase migration list --linked                         # confere: colunas Local e Remote iguais
```

Na primeira vez, se o terminal perguntar "Ok to proceed?", responda `y`.

**5. Carregue a configuração do evento.**
1. Abra `supabase/producao/01_configuracao.sql` no editor e copie tudo.
2. No painel, vá em *SQL Editor › New query*, cole e clique em **Run**.

Isso cria a edição 2027, os 5 perfis de acesso, o território/trilha e o palco iniciais, as 8 cotas, as 4 categorias de ingresso e os 8 camarotes. Não entra nenhum dado de exemplo.

**6. Crie o seu usuário administrador.**
1. Em *SQL Editor › New query*, troque o nome e o e-mail no comando abaixo e clique em **Run**:
   ```sql
   insert into profiles (name, email, status, role_id, event_id)
   values ('Cadu Rocha', 'seu.email@investsmart.com.br', 'convidado',
           '00000000-0000-4000-8002-000000000001',   -- perfil "Administrador da edição"
           '00000000-0000-4000-8001-0000000007eb');  -- SmartSummit 2027
   ```
2. Vá em *Authentication › Users › Add user › Create new user*.
3. Use **o mesmo e-mail**, defina uma senha e marque **Auto Confirm User**.

O banco liga esse login ao seu perfil. As outras pessoas você convida pelo próprio backoffice, em *Usuários › Convidar usuário*.

**7. Configure o login.**
- *Authentication › URL Configuration*: os endereços mudam conforme a fase. Veja o [Plano de ambientes por fase](#plano-de-ambientes-por-fase).
  - Agora, no localhost: Site URL `http://localhost:3001` e Redirect URLs `http://localhost:3001/login`.
  - Com o domínio: Site URL `https://admin.smartsummit.com.br` e Redirect URLs `https://admin.smartsummit.com.br/login`.
- *Authentication › Sign In / Providers › Email*: **desligue "Allow new users to sign up"**. Assim, só entra quem for convidado.
- *Authentication › Emails › SMTP Settings*: configure um e-mail próprio (Resend, Amazon SES, SendGrid) com remetente do domínio. O envio padrão do Supabase tem limite baixo: serve para testes, mas não para convidar a equipe toda.
- *Authentication › Emails › Templates*: traduza "Invite user" e "Reset password" para português.

**8. Teste no seu computador com o banco real.** Veja a [Fase 1 do plano de ambientes](#fase-1-localhost-com-o-banco-real), com os modelos de `.env.local` prontos.

**9. Publique o site e o backoffice** quando quiser: primeiro sem domínio ([Fase 2](#fase-2-online-sem-domínio-depois)), depois com o domínio ([Fase 3](#fase-3-domínio-oficial-depois)).

### Parte 2. Mudanças no banco

São raras. Só acontecem quando uma funcionalidade nova precisa de tabela ou coluna nova.

1. Crie o arquivo da mudança:
   ```bash
   npx supabase migration new nome_da_mudanca
   ```
   Ele cria `supabase/migrations/<data>_nome_da_mudanca.sql`. Escreva o SQL nesse arquivo.
2. Baixe um backup: no painel, *Database › Backups*. O plano Pro faz um backup por dia, e dá para baixar.
3. Aplique e confira:
   ```bash
   npx supabase db push --linked
   npx supabase migration list --linked
   ```
4. Envie o código (`git push`).

**Se der problema:** restaure o backup em *Database › Backups* e desfaça o código na Vercel (*Promote to Production* na versão anterior).

**Regras:**
- Nunca edite uma migração que já foi aplicada. Crie outra.
- Não crie nem altere tabelas à mão no painel. O que não está numa migração se perde quando o banco for recriado.

### Anexo: ambiente de homologação (opcional)

Se um dia vocês quiserem um ambiente de testes separado, com banco e endereço próprios (`admin-hml.smartsummit.com.br`), o passo a passo está no [DEPLOY.md](DEPLOY.md#anexo-ambiente-de-homologação-opcional). Os arquivos já estão prontos:
- `supabase/homologacao/01_dados_homologacao.sql`;
- a faixa "Homologação" no site e no backoffice;
- a variável `NEXT_PUBLIC_APP_ENV`.

## Plano de ambientes por fase

Dá para começar a testar com o banco real agora e deixar o site e o domínio para depois. Cada fase só acrescenta coisas: nada do que você fizer numa fase precisa ser desfeito na seguinte.

| Fase | Quando | Site | Backoffice | Banco |
|---|---|---|---|---|
| **1. Localhost** | Agora | http://localhost:3000 | http://localhost:3001 | Supabase `smartsummit` |
| **2. Online, sem domínio** | Quando quiser mostrar para outras pessoas | `https://<projeto-site>.vercel.app` | `https://<projeto-admin>.vercel.app` | o mesmo |
| **3. Domínio oficial** | Na hora de divulgar | https://smartsummit.com.br | https://admin.smartsummit.com.br | o mesmo |

### Fase 1. Localhost com o banco real

Antes: [Parte 1 do banco](#parte-1-criar-o-banco-uma-vez), itens 1 a 6, feitos.

**1. Login no Supabase.** No painel do Supabase, abra *Authentication › URL Configuration* e preencha:
- Site URL: `http://localhost:3001`
- Redirect URLs: `http://localhost:3001/login`

Desligue também "Allow new users to sign up", em *Sign In / Providers › Email*.

Nesta fase, o SMTP pode esperar. O e-mail padrão do Supabase envia poucos e-mails por hora, o que basta para testar convites e "esqueci minha senha" algumas vezes.

**2. Crie os dois `.env.local`** na pasta do projeto:
```bash
# Mac
cp apps/site/.env.example apps/site/.env.local
cp apps/admin/.env.example apps/admin/.env.local

# Windows (PowerShell)
copy apps\site\.env.example apps\site\.env.local
copy apps\admin\.env.example apps\admin\.env.local
```

Abra cada arquivo no editor, apague o conteúdo e cole o modelo abaixo. Troque o que está entre `< >` pelos dados do [item 3 da parte 1](#parte-1-criar-o-banco-uma-vez).

`apps/site/.env.local`:
```env
NEXT_PUBLIC_APP_ENV=local
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_ADMIN_URL=http://localhost:3001
NEXT_PUBLIC_SUPABASE_URL=https://<Project-ID>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<publishable key: sb_publishable_...>
NEXT_PUBLIC_DATA_AUDIENCE=public
NEXT_PUBLIC_EVENT_ID=00000000-0000-4000-8001-0000000007eb
```

`apps/admin/.env.local`:
```env
NEXT_PUBLIC_APP_ENV=local
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_ADMIN_URL=http://localhost:3001
NEXT_PUBLIC_SUPABASE_URL=https://<Project-ID>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<publishable key: sb_publishable_...>
NEXT_PUBLIC_EVENT_ID=00000000-0000-4000-8001-0000000007eb
SUPABASE_SERVICE_ROLE_KEY=<secret key: sb_secret_...>
```

- A secret key vai **só** no arquivo do admin.
- Os `.env.local` nunca vão para o Git. O `.gitignore` já impede isso.

**3. Rode e teste.**
```bash
npm run dev
```

- [ ] http://localhost:3001 manda para o login, e você entra com o usuário do item 6 da parte 1.
- [ ] O selo "Protótipo · dados fictícios" **não** aparece no topo. Se aparecer, o app não leu o `.env.local`: pare com Ctrl + C e rode `npm run dev` de novo.
- [ ] Cadastre um palestrante de teste, confirme e publique. Em até 1 minuto, ele aparece em http://localhost:3000/palestrantes.
- [ ] Abra http://localhost:3001/seja-palestrante em outra janela anônima, envie um cadastro com foto e veja se ele chega em *Palestrantes*.
- [ ] Convide um usuário em *Usuários*. O e-mail chega, e o link volta para `localhost:3001/login`.
- [ ] No fim, apague os dados de teste pelo backoffice.

**Atenção:** nesta fase, o seu computador grava direto no banco real. É o mesmo banco que o site vai usar depois.

### Fase 2. Online, sem domínio (depois)

1. **Vercel:** crie os dois projetos como no [DEPLOY.md, seção B3](DEPLOY.md#b3-dois-projetos-na-vercel), item 1, mas **sem** adicionar domínio. A Vercel dá um endereço `https://<nome-do-projeto>.vercel.app` para cada projeto. Anote os dois.
2. **Variáveis na Vercel:** cadastre as mesmas da tabela B3, com estas diferenças:

   | Variável | Valor na fase 2 |
   |---|---|
   | `NEXT_PUBLIC_APP_ENV` | `homologacao`: fica fora do Google e mostra a faixa "ambiente de teste" |
   | `NEXT_PUBLIC_SITE_URL` | o endereço `.vercel.app` do site |
   | `NEXT_PUBLIC_ADMIN_URL` | o endereço `.vercel.app` do backoffice |

3. **Supabase, em *Authentication › URL Configuration*:**
   - troque a Site URL pelo endereço `.vercel.app` do backoffice;
   - em Redirect URLs, **acrescente** `https://<backoffice>.vercel.app/login`, mantendo o de localhost.
4. **SMTP:** configure antes de convidar a equipe toda, conforme a parte 1, item 7.

### Fase 3. Domínio oficial (depois)

1. **Vercel:** em *Settings › Domains* de cada projeto, adicione `smartsummit.com.br` (e `www`) no site e `admin.smartsummit.com.br` no backoffice. Depois crie no DNS os registros que a Vercel mostrar.
2. **Variáveis na Vercel**, nos dois projetos:
   - `NEXT_PUBLIC_APP_ENV` = `producao`;
   - `NEXT_PUBLIC_SITE_URL` = `https://smartsummit.com.br`;
   - `NEXT_PUBLIC_ADMIN_URL` = `https://admin.smartsummit.com.br`.

   Depois, em *Deployments*, clique em **⋯ › Redeploy** nos dois projetos. Variáveis que começam com `NEXT_PUBLIC_` só valem depois de um novo deploy.
3. **Supabase:**
   - troque a Site URL por `https://admin.smartsummit.com.br`;
   - acrescente `https://admin.smartsummit.com.br/login` nas Redirect URLs.

   Quando ninguém mais testar pelo endereço `.vercel.app`, você pode tirar as URLs `.vercel.app` e de localhost.

## Estrutura

```
apps/
  site/                       smartsummit.com.br
    src/app/                  /, /sobre, /palestrantes, /programacao, /patrocinadores, /inscricoes, /palestrante/[slug]
    src/components/site/      header/footer, seções, kit de divulgação do palestrante
  admin/                      admin.smartsummit.com.br
    src/app/login/            /login (público)
    src/app/seja-palestrante/ /seja-palestrante (formulário público, sem login)
    src/app/(painel)/         /, /eventos, /palestrantes, /palestras, /patrocinadores, /palcos,
                              /programacao, /vendas, /camarotes, /tarefas, /usuarios, /usuarios/perfis
    src/app/api/invite/       convite de usuário (Supabase Auth, chave de serviço só no servidor)
    src/middleware.ts         login obrigatório (exceto /login e /seja-palestrante)
    src/lib/spreadsheet.ts    leitura de XLSX/CSV da importação
packages/
  shared/src/
    lib/data/                 DataSource (contrato), tipos, mock em memória + seed, supabase/ (cliente, adaptador, mapeamento)
    lib/auth.ts               login, sessão, recuperação de senha e convite
    lib/art/                  gerador das artes do palestrante (feed, stories, site)
    lib/urls.ts               siteUrl() / adminUrl(): links entre os dois apps
    components/ds/            componentes do DS HubSmart
    styles/ds/                tokens.css, base.css, hubsmart.css
scripts/
  dev.mjs                     npm run dev: sobe site e backoffice juntos (Windows, Mac, Linux)
  gen-seed-sql.mjs            npm run db:seed-sql
.github/workflows/            migrações automáticas ao enviar para a main (opcional)
supabase/
  migrations/                 esquema, RLS, funções, views públicas e buckets
  seed.sql                    dados iniciais + login de demonstração (só local)
  homologacao/                dados para um ambiente de homologação (opcional)
  producao/                   dados de produção: só a configuração do PRD (sem amostras, sem login)
  config.toml                 Supabase local
spa/                          versões de página única para os artefatos do protótipo
```

Nos dois apps, `@/…` procura primeiro em `apps/<app>/src` e depois em `packages/shared/src` (veja `paths` no `tsconfig.json` de cada app; `experimental.externalDir` no `next.config.ts`).

## Fora do escopo desta fase (PRD 2.3)

- **Financeiro** e **CRM/Leads** (pipeline e contatos): fora do backoffice. Os pedidos do "Seja patrocinador" ficam na tabela `leads` e viram notificação.
- **Busca de páginas** no header do backoffice: removida.

## Versões de página única (artefatos do protótipo)

```bash
SPA_SITE_URL=<url do artefato do site> SPA_ADMIN_URL=<url do artefato do backoffice> npm run spa
```

Gera `spa-dist/site` e `spa-dist/admin`, com navegação por hash (`#palestrantes`, `#usuarios-perfis`, `#login`) e os links cruzados apontando para os artefatos.

Os artefatos sempre usam os dados de exemplo em memória. Login de demonstração: `ana.ribeiro@exemplo.com` e senha `smart2027`.

## Lacunas do DS (montadas com tokens, a validar com o time de design)

Kanban (Palestrantes, Palestras e Tarefas) · Grade de programação · Mapa de camarotes · Calendário mensal · Matriz de permissões · Seletor de edição no header · Área de upload · Central de artes · Barras horizontais com legenda · Assistente de importação · Retrato/logo em miniatura na tabela.

Ícones fora do sprite do DS foram adicionados do Phosphor Regular (`npm run icons` regenera `packages/shared/src/components/ds/icons-data.ts`).
