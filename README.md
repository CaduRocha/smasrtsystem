# SmartSummit 2027 · Site + Backoffice

Monorepo com **duas aplicações Next.js 15** (App Router, React 19, TypeScript), cada uma no seu endereço, um pacote de código compartilhado e o banco Supabase.

| App | Pasta | Endereço de produção | Local |
|---|---|---|---|
| Site público | `apps/site` | `https://smartsummit.com.br` (domínio principal) | http://localhost:3000 |
| Backoffice (+ formulário público `/seja-palestrante`) | `apps/admin` | `https://admin.smartsummit.com.br` | http://localhost:3001 |
| Código compartilhado | `packages/shared` | (não é publicado sozinho) | — |
| Banco, Auth e arquivos | `supabase/` | projetos Supabase (homologação e produção) | `npx supabase start` |

> **Instalar no seu computador:** seção "Instalação passo a passo". **Criar o banco de homologação e subir em produção:** seção "Banco de dados no Supabase". **Publicar na Vercel:** [DEPLOY.md](DEPLOY.md). Avaliação e modelo do banco: [docs/BANCO.md](docs/BANCO.md).
>
> Sem as variáveis do Supabase os apps rodam com os dados de exemplo em memória (1 amostra de cada funcionalidade). Com elas, usam o Supabase: mesmas telas, nada muda no código.

## Instalação passo a passo

Há três jeitos de rodar no seu computador:

| Modo | Para quê | Precisa de |
|---|---|---|
| **1. Demonstração** | Navegar nas telas. Os dados ficam em memória e nada é gravado. | Node.js |
| **2. Banco de homologação (recomendado, sem Docker)** | Testar de verdade: login, gravação, fotos e convites, no banco de teste da nuvem | Node.js + o projeto `smartsummit-hml` criado no Supabase ([parte 1](#parte-1-criar-o-banco-de-homologação)) |
| **3. Banco local (opcional)** | Testar migrações novas sem mexer em nenhum banco da nuvem | Node.js + Docker Desktop |

**O Docker não é obrigatório.** Ele só serve para o modo 3. Criar e atualizar os bancos de homologação e produção também funciona sem Docker.

Para publicar o site e o backoffice (Vercel, domínios), veja o [DEPLOY.md](DEPLOY.md), seção B4.

### Passo 1. Instale o Node.js (uma vez por computador)

1. Acesse https://nodejs.org e baixe a versão **LTS** (22 ou mais nova). Instale com as opções padrão.
2. Feche o terminal e abra de novo:
   - **Windows:** menu Iniciar › "PowerShell".
   - **Mac:** Spotlight (Cmd + Espaço) › "Terminal".
3. Confira a instalação:
   ```bash
   node -v    # deve mostrar v22.x (ou v20 em diante)
   npm -v     # deve mostrar 10.x ou mais
   ```

Se aparecer "comando não encontrado", reinicie o computador e tente de novo.

### Passo 2. Pegue o código

Escolha uma das opções.

**Opção A, pelo arquivo zip:**
1. Descompacte o `smartsummit-monorepo.zip`. Ele cria a pasta `smartsummit`.
2. Coloque essa pasta num lugar fácil, por exemplo `Documentos/smartsummit`.
3. Evite pastas sincronizadas (OneDrive, iCloud, Google Drive): elas deixam a instalação lenta.

**Opção B, pelo GitHub**, depois que o repositório existir:
```bash
git clone git@github.com:<organizacao>/smartsummit.git
```

### Passo 3. Abra o terminal na pasta do projeto

```bash
# Windows (PowerShell)
cd $HOME\Documents\smartsummit

# Mac
cd ~/Documents/smartsummit
```

Para conferir se está na pasta certa, rode `ls` (Mac) ou `dir` (Windows). A lista deve mostrar `apps`, `packages`, `supabase` e `package.json`.

Se você usa o VS Code, também pode abrir a pasta em *File › Open Folder* › `smartsummit`. Depois abra *Terminal › New Terminal*: ele já começa na pasta certa.

### Passo 4. Instale as dependências

Rode uma vez agora, e de novo sempre que o `package.json` mudar:

```bash
npm install
```

- Leva de 1 a 3 minutos e cria a pasta `node_modules`.
- Avisos amarelos (`npm warn`) são normais.
- Só mensagens com `npm error` precisam de atenção. Veja "Problemas comuns" abaixo.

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

- A primeira página demora alguns segundos para compilar. As outras abrem rápido.
- Para parar, aperte **Ctrl + C** no terminal.

### Passo 6. Modo 2: com o banco de homologação (sem Docker)

Antes, crie o banco de homologação seguindo a [parte 1](#parte-1-criar-o-banco-de-homologação) logo abaixo.

1. Crie os arquivos de configuração a partir dos modelos:
   ```bash
   # Mac
   cp apps/site/.env.example apps/site/.env.local
   cp apps/admin/.env.example apps/admin/.env.local

   # Windows (PowerShell)
   copy apps\site\.env.example apps\site\.env.local
   copy apps\admin\.env.example apps\admin\.env.local
   ```
2. Abra os dois `.env.local` no editor e troque estes valores pelos do projeto **smartsummit-hml**. Eles ficam no painel do Supabase, em *Project Settings › API Keys* e *Data API*.

   | Variável | Valor | Em qual arquivo |
   |---|---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | Project URL (`https://<ref>.supabase.co`) | nos dois |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | **Publishable key** (`sb_publishable_…`) | nos dois |
   | `SUPABASE_SERVICE_ROLE_KEY` | **Secret key** (`sb_secret_…`) | **só** em `apps/admin/.env.local` |
   | `NEXT_PUBLIC_APP_ENV` | `homologacao` | nos dois |

   - Os nomes das variáveis são antigos, mas aceitam as chaves novas.
   - Em projetos mais antigos, as chaves aparecem como `anon` e `service_role`, na aba *Legacy API Keys*. Elas também funcionam.
3. Rode `npm run dev` e entre no backoffice com o administrador que você criou na parte 1.
4. O que você cadastrar aqui fica no banco de homologação.

**Nunca coloque as chaves de produção no seu computador.**

Para voltar ao modo demonstração, apague ou renomeie os dois `.env.local` e rode `npm run dev` de novo.

### Passo 7. Modo 3: banco local com Docker (opcional)

1. Instale o **Docker Desktop** (https://www.docker.com/products/docker-desktop). Abra o programa e espere ele mostrar "running".
2. Na pasta do projeto, rode:
   ```bash
   npx supabase start
   ```
   - Na primeira vez, ele baixa as imagens e leva de 5 a 10 minutos.
   - Ele cria o banco e carrega os dados de exemplo.
   - No fim, mostra a `API URL`, a publishable key e a secret key. Para ver de novo, use `npx supabase status`.
3. Copie os `.env.example` para `.env.local`, como no passo 6. A URL local (`http://127.0.0.1:54321`) já vem preenchida. Cole as duas chaves como na tabela do passo 6.
4. Rode `npm run dev` e entre com `ana.ribeiro@exemplo.com` e a senha `smart2027`.

Endereços úteis:
- Painel do banco: http://localhost:54323
- E-mails de teste: http://localhost:54324

Comandos do banco local:
- `npx supabase stop`: desliga o banco.
- `npx supabase db reset`: apaga tudo e recria com os dados de exemplo.

### Problemas comuns

| Sintoma | Solução |
|---|---|
| `node` ou `npm` "não é reconhecido" | Reinstale o Node.js LTS e abra um terminal novo. |
| PowerShell: "a execução de scripts foi desabilitada" | Rode uma vez `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` e confirme com `S`. |
| `npm install` falha com erro de rede ou certificado | Rede corporativa ou proxy. Tente em outra rede ou peça à TI o proxy do npm (`npm config set proxy …`). |
| `Port 3000 is in use` (ou 3001) | Outro programa usa a porta. Feche o outro terminal com `npm run dev` ou reinicie o computador. |
| Backoffice volta sempre para o login (modo 2 ou 3) | Confira a URL e a publishable key nos dois `.env.local`. No modo 2, confira se `http://localhost:3001/login` está nas Redirect URLs do projeto hml. No modo 3, confira se o `npx supabase start` está rodando. |
| `db push` pede senha e dá erro de autenticação | É a senha do banco (Database password) daquele projeto. Se perdeu, gere outra em *Project Settings › Database › Reset database password*. |
| Não sei em qual banco o CLI está ligado | Mac: `cat supabase/.temp/project-ref`. Windows: `type supabase\.temp\project-ref`. Compare com o Project ID no painel. |
| `npx supabase start` diz que o Docker não está rodando | Abra o Docker Desktop e espere ele ficar "running". |
| Mudei o `.env.local` e nada mudou | Pare com Ctrl + C e rode `npm run dev` de novo. |
| Telas quebradas depois de atualizar o código | Rode `npm install` de novo. Se não resolver, apague as pastas `node_modules`, `apps/site/.next` e `apps/admin/.next` e instale outra vez. |

### Comandos úteis

```bash
npm run dev            # site em :3000 e backoffice em :3001
npm run dev:site       # só o site
npm run dev:admin      # só o backoffice
npm run typecheck      # confere os tipos dos dois apps
npm run build          # build de produção dos dois apps
npm run db:seed-sql    # gera os dados de cada ambiente (local, homologação, produção) a partir dos dados de exemplo
npm run db:status      # migrações aplicadas no banco ligado
```

## Banco de dados no Supabase: homologação e produção

São dois projetos separados no Supabase, cada um com seu banco, seus usuários e seus arquivos:

| | Homologação | Produção |
|---|---|---|
| Projeto | `smartsummit-hml` | `smartsummit-prod` |
| Para quê | Testar antes, com dados de exemplo | O evento de verdade |
| Dados iniciais | `supabase/homologacao/01_dados_homologacao.sql` | `supabase/producao/01_configuracao.sql`, só a configuração |
| Plano | Free ou Pro | **Pro**, porque no Free o projeto pausa depois de 1 semana sem uso e não tem backup |

Nenhum passo abaixo precisa de Docker. Todos os comandos rodam na pasta do projeto (passo 3 da instalação).

### Parte 0. Preparar (uma vez)

1. Crie uma conta em https://supabase.com. Pode entrar com o GitHub.
2. Crie uma organização em *Dashboard › New organization*.
   - Nome: "InvestSmart".
   - Plano: **Pro**, para o banco de produção ficar sempre no ar e com backup diário.
3. No terminal, conecte o CLI à sua conta:
   ```bash
   npx supabase login
   ```
   Ele abre o navegador para você autorizar. Depois volte ao terminal.

### Parte 1. Criar o banco de homologação

**1. Crie o projeto.** Vá em *Dashboard › New project* e preencha:
- Organization: InvestSmart
- Project name: `smartsummit-hml`
- Database password: clique em **Generate a password** e **guarde num gerenciador de senhas**. Você vai usar essa senha no passo 3.
- Region: **South America (São Paulo)**
- Clique em **Create new project** e espere uns 2 minutos, até o painel ficar verde.

**2. Anote os dados do projeto.**

| O quê | Onde fica no painel |
|---|---|
| Project ID (o "ref", 20 letras) | *Project Settings › General* |
| Project URL | *Project Settings › Data API* |
| Publishable key e Secret key | *Project Settings › API Keys*. Se aparecer **Create new API keys**, clique para criar. |

A Secret key é como uma senha de administrador: só vai no backoffice e nunca no site.

**3. Ligue o CLI a este projeto.**
```bash
npx supabase link --project-ref <ID-do-projeto-hml>
```
Quando ele pedir, digite a senha do banco do passo 1. Os caracteres não aparecem enquanto você digita.

**4. Crie as tabelas, as regras de acesso e as pastas de arquivos.**
```bash
npx supabase db push
```
- Ele lista as migrações que vão entrar: `20261209000000_init.sql` e `20261210000000_tags_palestras.sql`.
- Confirme com `Y`.

Para conferir:
```bash
npx supabase migration list
```
As colunas *Local* e *Remote* devem mostrar as mesmas datas.

**5. Carregue os dados de homologação.**
1. Abra o arquivo `supabase/homologacao/01_dados_homologacao.sql` no editor e copie tudo (Ctrl + A, Ctrl + C).
2. No painel, vá em *SQL Editor › New query*, cole e clique em **Run**.
3. Deve aparecer "Success. No rows returned".

**6. Crie o seu usuário administrador.**
1. Em *SQL Editor › New query*, cole o comando abaixo, troque o nome e o e-mail, e clique em **Run**:
   ```sql
   insert into profiles (name, email, status, role_id, event_id)
   values ('Cadu Rocha', 'seu.email@investsmart.com.br', 'convidado',
           '00000000-0000-4000-8002-000000000001',   -- perfil "Administrador da edição"
           '00000000-0000-4000-8001-0000000007eb');  -- SmartSummit 2027
   ```
2. Vá em *Authentication › Users › Add user › Create new user*.
3. Use **o mesmo e-mail**, defina uma senha e marque **Auto Confirm User**.
4. O banco liga esse login ao perfil sozinho.

**7. Configure o login.**
- Em *Authentication › URL Configuration*:
  - Site URL: `https://admin-hml.smartsummit.com.br`
  - Redirect URLs: adicione `https://admin-hml.smartsummit.com.br/login` e também `http://localhost:3001/login`, para o modo 2 funcionar no seu computador.
- Em *Authentication › Sign In / Providers › Email*: **desligue "Allow new users to sign up"**. Assim, só entra quem for convidado.
- Em *Authentication › Emails › SMTP Settings*: configure um e-mail próprio (Resend, Amazon SES ou SendGrid). Sem isso, convites e "esqueci minha senha" ficam limitados a poucos envios.

**8. Teste.** Siga o passo 6 da instalação (modo 2) e entre no backoffice com o seu e-mail.

### Parte 2. Subir no banco de produção

Faça só depois de testar em homologação.

**1. Crie o projeto.** Mesmo caminho da parte 1, mas com:
- Project name: `smartsummit-prod`
- Senha do banco: uma senha **nova**, diferente da de homologação. Guarde também.
- Organização no plano **Pro**.

**2. Anote** o Project ID, a URL e as chaves, como na parte 1.

**3. Ligue o CLI à produção e confira o ID antes de seguir.**
```bash
npx supabase link --project-ref <ID-do-projeto-prod>
```

**4. Crie as tabelas.**
```bash
npx supabase db push
npx supabase migration list
```

**5. Carregue só a configuração.**
- Em *SQL Editor*, cole e rode `supabase/producao/01_configuracao.sql`.
- Ele cria a edição 2027, os 5 perfis, as 8 cotas, as 4 categorias de ingresso e os 8 camarotes livres.
- Não entra nenhum dado de exemplo.

**6. Crie o administrador.** Mesmo SQL e mesmos passos da parte 1, item 6.

**7. Configure o login.**
- Site URL: `https://admin.smartsummit.com.br`
- Redirect URLs: `https://admin.smartsummit.com.br/login`. Em produção, não coloque localhost.
- Desligue "Allow new users to sign up".
- Configure o SMTP com o remetente do domínio.
- Traduza os modelos de e-mail "Invite user" e "Reset password".

**8. Volte o CLI para homologação.** Assim, o próximo comando não cai em produção sem querer:
```bash
npx supabase link --project-ref <ID-do-projeto-hml>
```

**9. Publique o site e o backoffice** na Vercel com as chaves de produção ([DEPLOY.md](DEPLOY.md), seção B4).

### Parte 3. Mudanças no banco depois que estiver no ar

Toda mudança de banco é um arquivo novo de migração, aplicado primeiro em homologação e depois em produção.

1. **Crie a migração:**
   ```bash
   npx supabase migration new nome_da_mudanca
   ```
   Ele cria `supabase/migrations/<data>_nome_da_mudanca.sql`. Escreva o SQL nesse arquivo.
2. **Aplique em homologação e teste:**
   ```bash
   npx supabase link --project-ref <ID-hml>
   npx supabase db push
   ```
3. **Tire um backup da produção.**
   - No plano Pro, o Supabase já faz backup diário, em *Database › Backups*.
   - Para uma cópia na hora, sem Docker: *Database › Backups › Download*.
   - Com Docker instalado, também dá: `npx supabase db dump --data-only -f dados-prod.sql`.
4. **Aplique em produção e volte para homologação:**
   ```bash
   npx supabase link --project-ref <ID-prod>
   npx supabase db push
   npx supabase link --project-ref <ID-hml>
   ```

**Regras:**
- Antes de todo `db push`, confira em qual banco está ligado:
  - **Mac:** `cat supabase/.temp/project-ref`
  - **Windows:** `type supabase\.temp\project-ref`
- Nunca edite uma migração que já subiu: crie outra.
- Nunca crie ou altere tabelas à mão no painel de produção.
- Dados de homologação não vão para produção. Só o esquema (as migrações) sobe.
- Para automatizar os passos 2 e 4 pelo GitHub, veja o [DEPLOY.md](DEPLOY.md), seção B5.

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
.github/workflows/            migrações automáticas (develop → homologação, main → produção)
supabase/
  migrations/                 esquema, RLS, funções, views públicas e buckets
  seed.sql                    dados iniciais + login de demonstração (só local)
  homologacao/                dados de homologação: configuração + 1 amostra de cada (sem login)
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
