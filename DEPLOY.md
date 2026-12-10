# Como subir o SmartSummit (localhost, homologação e produção)

Dois apps Next.js no mesmo repositório, um banco Supabase:

| App | Pasta | Produção | Local |
|---|---|---|---|
| Site público | `apps/site` | https://smartsummit.com.br | http://localhost:3000 |
| Backoffice (inclui o formulário público "Cadastro de Palestrante") | `apps/admin` | https://admin.smartsummit.com.br | http://localhost:3001 |
| Banco, Auth e arquivos | `supabase/` | projeto Supabase (um por ambiente) | Supabase local (Docker) |

Avaliação do banco e decisões: `docs/BANCO.md`.

**Dados iniciais por ambiente.**
- **Local e homologação:** a configuração do PRD mais uma amostra de cada funcionalidade.
  - Configuração do PRD: 5 perfis de acesso, 8 categorias de cota, 4 categorias de ingresso e os 8 camarotes.
  - Amostras: 1 palestrante confirmado (com artes aprovadas, cupons e link público), 1 cadastro recebido pelo formulário, 1 palestra com sessão e tags, 1 patrocinador, 1 venda com a importação, 1 camarote vendido, 1 tarefa, 1 notificação e 1 usuário.
- **Produção:** só a configuração, sem amostras.

---

## Requisitos

- Node.js 20 ou mais novo (testado no 22) e npm 10.
- Conta no Supabase e conta na Vercel (para produção).
- Docker Desktop: **opcional**, só para rodar o banco dentro do computador. Sem Docker, use o banco de homologação (README, modo 2).
- O Supabase CLI roda via `npx supabase …`, sem instalar nada global.

---

## A. Localhost

### A1. Rápido, sem banco (dados em memória)

```bash
npm install
npm run dev
```

- O site abre em http://localhost:3000 e o backoffice em http://localhost:3001.
- Login: `ana.ribeiro@exemplo.com`, senha `smart2027`.
- Nada é gravado: recarregar a página volta aos dados de exemplo.

### A2. Com o banco local (Supabase em Docker)

1. Abra o Docker Desktop.
2. Na raiz do projeto, suba o Supabase:
   ```bash
   npx supabase start
   ```
   - Na primeira vez ele baixa as imagens, o que leva alguns minutos.
   - Ele aplica `supabase/migrations` e roda `supabase/seed.sql` sozinho.
   - No fim, mostra a **API URL**, a **publishable key** e a **secret key**. Para ver de novo: `npx supabase status`.
3. Crie os arquivos de ambiente a partir dos exemplos:
   ```bash
   cp apps/site/.env.example apps/site/.env.local
   cp apps/admin/.env.example apps/admin/.env.local
   ```
   - Cole a publishable key nos dois arquivos (`NEXT_PUBLIC_SUPABASE_ANON_KEY`).
   - Cole a secret key só no `.env.local` do admin (`SUPABASE_SERVICE_ROLE_KEY`).
   - A URL local já vem preenchida: `http://127.0.0.1:54321`.
4. Rode os apps:
   ```bash
   npm run dev
   ```
5. Entre no backoffice com `ana.ribeiro@exemplo.com`, senha `smart2027`. Esse login só existe no seed local.

Endereços úteis:

| O quê | Endereço |
|---|---|
| Painel do banco (Studio) | http://localhost:54323 |
| Caixa de e-mails falsos (convites e recuperação de senha) | http://localhost:54324 |

Comandos do dia a dia:

| Comando | O que faz |
|---|---|
| `npx supabase db reset` | Apaga tudo e recria o banco com a migração e o seed |
| `npx supabase stop` | Desliga o banco |
| `npm run db:seed-sql` | Gera de novo os dados de local, homologação e produção, depois de mudar `packages/shared/src/lib/data/mock/seed.ts` |

---

## B. Produção e homologação

> Ordem em qualquer ambiente: **primeiro o banco, depois a Vercel.** O site lê o banco durante o build.

### B0. Escolha o caminho

| | Caminho 1: só produção | Caminho 2: homologação + produção (recomendado) |
|---|---|---|
| Projetos no Supabase | 1 (`smartsummit-prod`) | 2 (`smartsummit-hml` e `smartsummit-prod`) |
| Onde testar antes de publicar | localhost | `hml.smartsummit.com.br` e `admin-hml.smartsummit.com.br` com banco próprio |
| Risco | Mudança de banco vai direto para o banco real | Toda migração roda antes em homologação |
| Branches no Git | `main` | `develop` (homologação) e `main` (produção) |

**Custos e planos do Supabase:**
- **Produção no plano Pro.** No plano Free, o projeto pausa depois de 1 semana sem uso, e o Free também não tem backup. No Pro o projeto não pausa e tem backup diário, guardado por 7 dias.
- **Homologação, duas opções:**
  - na mesma organização Pro: soma cerca de US$ 10 por mês e nunca pausa;
  - numa organização Free separada: não custa nada, mas pausa se ficar 1 semana parada. Para reativar, é só abrir o painel do projeto.
- Confira os valores atuais em https://supabase.com/pricing.

Para o **Caminho 1**, siga só as linhas marcadas "produção" em cada passo. Para o **Caminho 2**, faça cada passo duas vezes: primeiro em homologação, depois em produção.

**O que vai para cada banco:**

| Arquivo | Local | Homologação | Produção |
|---|---|---|---|
| `supabase/migrations/*.sql` (esquema: tabelas, RLS, funções, arquivos) | automático | `db push` | `db push` |
| `supabase/seed.sql` (configuração + amostras + login de demonstração) | automático | não | não |
| `supabase/homologacao/01_dados_homologacao.sql` (configuração + 1 amostra de cada, sem login) | não | uma vez | não |
| `supabase/producao/01_configuracao.sql` (só configuração: edição 2027, 5 perfis, território/trilha e palco iniciais, 8 cotas, 4 categorias de ingresso, 8 camarotes livres) | não | não | uma vez |

### B1. Código no GitHub

```bash
git init && git add . && git commit -m "SmartSummit 2027"
git branch -M main
git remote add origin git@github.com:<organizacao>/smartsummit.git
git push -u origin main
# Caminho 2: branch de homologação
git checkout -b develop && git push -u origin develop
```

O `.gitignore` já deixa de fora `node_modules`, `.next`, os arquivos `.env*` (exceto os `.env.example`) e `spa-dist`.

### B2. Criar o projeto no Supabase

Faça uma vez por ambiente, em https://supabase.com/dashboard › *New project*.

| | Homologação | Produção |
|---|---|---|
| Nome | `smartsummit-hml` | `smartsummit-prod` |
| Região | South America (São Paulo) | South America (São Paulo) |
| Senha do banco | Gere uma e guarde | Gere **outra**, diferente, e guarde |

Depois de criado, anote de cada projeto:
- **Ref do projeto** (*Project Settings › General*): o código de 20 letras que também aparece na URL.
- **Project URL** (*Project Settings › Data API*), **publishable key** (`sb_publishable_…`) e **secret key** (`sb_secret_…`) (*Project Settings › API Keys*). Em projetos antigos elas aparecem como `anon` e `service_role` (aba *Legacy API Keys*); as duas formas funcionam. A secret key só vai no backoffice.

### B3. Aplicar o banco

Na raiz do projeto:

```bash
npx supabase login                                   # uma vez por computador

# homologação
npx supabase link --project-ref <ref-hml>
npx supabase db push                                 # aplica as migrações
npx supabase migration list                          # confere: Local e Remote iguais

# produção (só depois de testar em homologação)
npx supabase link --project-ref <ref-prod>
npx supabase db push
npx supabase migration list
```

- O `link` diz ao CLI em qual banco ele vai mexer. **Confira o ref antes de cada `db push`.** Para ver qual banco está ligado, rode `cat supabase/.temp/project-ref`.
- Atalho no Mac ou Linux: exporte `SUPABASE_REF_HML` e `SUPABASE_REF_PROD` e use `npm run db:hml` ou `npm run db:prod`. No Windows, use os comandos acima.
- O `db push` aplica só as migrações que faltam. Se você já tinha subido a primeira versão, ele aplica apenas `20261210000000_tags_palestras.sql`.
- O `db push` **não** carrega dados. Isso é o próximo passo.

**Carregar os dados, uma vez por ambiente.** No painel do projeto, abra *SQL Editor*, cole o arquivo e rode:
- homologação: `supabase/homologacao/01_dados_homologacao.sql`
- produção: `supabase/producao/01_configuracao.sql`

Os dois arquivos podem rodar de novo sem duplicar nada (`on conflict do nothing`).

**Criar o primeiro administrador**, em cada ambiente. No *SQL Editor*, troque o nome e o e-mail e rode:

```sql
insert into profiles (name, email, status, role_id, event_id)
values ('Cadu Rocha', 'seu.email@investsmart.com.br', 'convidado',
        '00000000-0000-4000-8002-000000000001',   -- perfil "Administrador da edição"
        '00000000-0000-4000-8001-0000000007eb');  -- SmartSummit 2027
```

Depois crie o login dele:
1. Vá em *Authentication › Users › Add user*, com **o mesmo e-mail**.
2. Escolha uma das opções:
   - "Create new user" com senha, marcando "Auto Confirm User";
   - "Send invitation".
3. O banco liga o login ao perfil pelo e-mail e ativa o acesso.

Os próximos usuários você convida de dentro do backoffice, em *Usuários › Convidar usuário*.

Em homologação, apague o usuário de exemplo depois (`delete from profiles where email = 'ana.ribeiro@exemplo.com';`) ou mantenha, se quiser criar um login de teste com esse e-mail.

**Configurar a autenticação**, em cada ambiente:

| Onde | Homologação | Produção |
|---|---|---|
| *Authentication › URL Configuration › Site URL* | `https://admin-hml.smartsummit.com.br` | `https://admin.smartsummit.com.br` |
| *Redirect URLs* | `https://admin-hml.smartsummit.com.br/login` e `http://localhost:3001/login` | `https://admin.smartsummit.com.br/login` |
| *Sign In / Providers › Email › Allow new users to sign up* | **desligado** | **desligado** |
| *Emails › SMTP* | SMTP próprio. Pode ser o mesmo de produção, com remetente `hml@` | SMTP próprio (Resend, Amazon SES, SendGrid…) com remetente do domínio |
| *Emails › Templates* "Invite user" e "Reset password" | em português | em português |

O e-mail padrão do Supabase tem limite baixo de envios e não serve para convites e recuperação de senha.

### B4. Vercel: dois projetos, dois ambientes

1. Em *Add New › Project*, importe o repositório **duas vezes**:

   | Projeto | Root Directory | Domínio de produção (branch `main`) | Domínio de homologação (branch `develop`) |
   |---|---|---|---|
   | `smartsummit-site` | `apps/site` | `smartsummit.com.br` e `www.smartsummit.com.br` | `hml.smartsummit.com.br` |
   | `smartsummit-admin` | `apps/admin` | `admin.smartsummit.com.br` | `admin-hml.smartsummit.com.br` |

   - Em cada projeto, deixe ligado **"Include files outside of the Root Directory in the Build Step"**: o código compartilhado fica em `packages/shared`.
   - **Domínio de homologação:** em *Settings › Domains › Add*, informe o domínio e, em "Git Branch", escolha `develop`.

2. Cadastre as variáveis em *Settings › Environment Variables*.
   - Coluna **Production**: marque só o ambiente *Production*.
   - Coluna **Preview (develop)**: marque *Preview* e, em "Branch", escolha `develop`.

   **Site (`smartsummit-site`):**

   | Variável | Production | Preview (develop) |
   |---|---|---|
   | `NEXT_PUBLIC_APP_ENV` | `producao` | `homologacao` |
   | `NEXT_PUBLIC_SITE_URL` | `https://smartsummit.com.br` | `https://hml.smartsummit.com.br` |
   | `NEXT_PUBLIC_ADMIN_URL` | `https://admin.smartsummit.com.br` | `https://admin-hml.smartsummit.com.br` |
   | `NEXT_PUBLIC_SUPABASE_URL` | URL do projeto prod | URL do projeto hml |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | publishable key prod | publishable key hml |
   | `NEXT_PUBLIC_EVENT_ID` | `00000000-0000-4000-8001-0000000007eb` | o mesmo |
   | `NEXT_PUBLIC_DATA_AUDIENCE` | `public` | `public` |

   **Backoffice (`smartsummit-admin`):** as mesmas variáveis do site, com duas diferenças:
   - **sem** `NEXT_PUBLIC_DATA_AUDIENCE`;
   - **com** `SUPABASE_SERVICE_ROLE_KEY`: a secret key de prod em Production e a de hml em Preview (develop).

   Regras para não errar:
   - A `SUPABASE_SERVICE_ROLE_KEY` **nunca** vai no projeto do site.
   - Nunca coloque chaves de produção em *Preview*. Fora de `develop`, uma branch qualquer não deve apontar para o banco real.

3. Faça o deploy: um push na `develop` publica homologação, e um push na `main` publica produção.
   - Fora de produção (`NEXT_PUBLIC_APP_ENV` diferente de `producao`), o site não é indexado e mostra a faixa "Homologação".
   - O backoffice mostra o selo "Homologação".

4. **DNS de `smartsummit.com.br`:** crie os registros que a Vercel mostrar para cada domínio:
   - registro A ou ALIAS na raiz;
   - CNAME para `www`, `admin`, `hml` e `admin-hml`.

   O certificado HTTPS sai sozinho.

### B5. Rotina de mudanças (Caminho 2)

```
sua branch → develop (homologação: testa) → main (produção)
```

1. **Mudança de banco:** crie um arquivo novo de migração.
   ```bash
   npx supabase migration new nome_da_mudanca   # cria supabase/migrations/<data>_nome_da_mudanca.sql
   npx supabase db reset                        # testa no banco local
   ```
2. Faça o merge na `develop`.
   - A Vercel publica homologação.
   - Aplique a migração em homologação com `npm run db:hml` ou com `link` + `db push`.
3. Teste em `admin-hml.smartsummit.com.br`.
4. Faça o merge da `develop` na `main`.
   - Antes, tire um backup do banco de produção: no painel, *Database › Backups* (o plano Pro faz um por dia). Com Docker instalado, também dá pelo terminal:
     ```bash
     npx supabase link --project-ref <ref-prod>
     npx supabase db dump -f backup-prod-$(date +%F).sql               # esquema (precisa de Docker)
     npx supabase db dump --data-only -f dados-prod-$(date +%F).sql    # dados (precisa de Docker)
     ```
   - Aplique a migração com `npm run db:prod`. A Vercel publica produção.

**Automático (opcional):** o arquivo `.github/workflows/supabase-migrations.yml` roda o `db push` sozinho quando uma migração muda: na `develop` vai para homologação, na `main` vai para produção. Para ligar:
- Em GitHub › *Settings › Environments*, crie os ambientes `homologacao` e `producao`.
- Em cada ambiente, cadastre os segredos `SUPABASE_PROJECT_ID` (o ref) e `SUPABASE_DB_PASSWORD`.
- Em `producao`, ative "Required reviewers" para exigir aprovação antes de mexer no banco real.
- Em *Secrets and variables › Actions*, cadastre `SUPABASE_ACCESS_TOKEN`. O token é gerado em https://supabase.com/dashboard/account/tokens.

**Regras do banco:**
- Nunca edite uma migração que já subiu. Toda mudança é um arquivo novo.
- Nunca altere tabelas à mão no painel de produção: o que não está em migração se perde no próximo ambiente.
- Os dados de homologação não vão para produção. O que sobe é só o esquema (migrações).
- `npm run db:status` mostra quais migrações já estão no banco ligado.

### B6. Conferência depois de subir

Em homologação, que tem amostras:
- [ ] O site mostra o palestrante, a palestra na programação e o patrocinador de exemplo. O link `https://hml.smartsummit.com.br/palestrante/rafael-moreira` abre.
- [ ] A faixa "Homologação" aparece no site, e o selo aparece no backoffice.

Nos dois ambientes:
- [ ] Sem login, o backoffice manda para `/login`.
- [ ] O login do administrador funciona.
- [ ] "Esqueci minha senha" manda o e-mail, e o link volta para criar a senha.
- [ ] O convite de usuário em *Usuários* chega, o convidado cria a senha e entra.
- [ ] O formulário `/seja-palestrante` do backoffice funciona sem login. O envio aparece em *Palestrantes* como "Cadastro recebido", com a foto.
- [ ] Confirmar o palestrante e enviar a foto gera as artes. Depois de aprovadas, as artes aparecem no link público.
- [ ] Os cupons gerados e marcados como "Já cadastrado na Sympla" fazem o cupom dos amigos aparecer no link público.
- [ ] Palestras: criar uma tag digitando, salvar e filtrar por ela.
- [ ] A importação de uma planilha de pedidos da Sympla (XLSX ou CSV) funciona em *Vendas*.
- [ ] O formulário "Seja patrocinador" do site gera uma notificação no backoffice.
- [ ] Em *Edições do evento*, o link oficial da Sympla está correto.

Em produção, que começa sem amostras:
- [ ] O site abre sem palestrantes e sem patrocinadores. O conteúdo aparece conforme o time cadastra e publica.
- [ ] O site **é** indexado: o cabeçalho `X-Robots-Tag` não aparece. O backoffice continua com `noindex`.

### B7. Backup e recuperação

- **Plano Pro:** backup diário automático, guardado por 7 dias. Para restaurar, use *Database › Backups*.
- **Antes de mudança grande:** baixe o backup mais recente no painel, ou faça o `db dump` do passo B5 (precisa de Docker).
- **Restaurar um dump num banco vazio:** primeiro `npx supabase db push`, depois rode o arquivo de dados no *SQL Editor* ou com `psql`.

---

## Segurança, em resumo

- A secret key (`SUPABASE_SERVICE_ROLE_KEY`) só existe no projeto do backoffice, sem `NEXT_PUBLIC_`. Ela é usada apenas na rota de convite.
- Visitantes do site leem só views públicas, sem CPF, e-mail, telefone, valores ou cortesias.
- O formulário público só grava, por funções do banco.
- Todas as tabelas têm RLS, com a regra "mesma edição do usuário + permissão do módulo".
- O backoffice não é indexado (`X-Robots-Tag: noindex`) e exige login, exceto em `/login` e `/seja-palestrante`.
