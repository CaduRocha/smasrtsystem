# Como subir o SmartSummit (localhost e produção)

Dois apps Next.js no mesmo repositório, um banco Supabase:

| App | Pasta | Produção | Local |
|---|---|---|---|
| Site público | `apps/site` | https://smartsummit.com.br | http://localhost:3000 |
| Backoffice (inclui o formulário público "Cadastro de Palestrante") | `apps/admin` | https://admin.smartsummit.com.br | http://localhost:3001 |
| Banco, Auth e arquivos | `supabase/` | projeto Supabase `smartsummit` | Supabase local (Docker, opcional) |

Avaliação do banco e decisões: `docs/BANCO.md`.

**Dados iniciais.**
- **Local (demonstração e banco local):** a configuração do PRD mais uma amostra de cada funcionalidade.
  - Configuração do PRD: 5 perfis de acesso, 8 categorias de cota, 4 categorias de ingresso e os 8 camarotes.
  - Amostras: 1 palestrante confirmado (com artes aprovadas, cupons e link público), 1 cadastro recebido pelo formulário, 1 palestra com sessão e tags, 1 patrocinador, 1 venda com a importação, 1 camarote vendido, 1 tarefa, 1 notificação e 1 usuário.
- **Produção:** só a configuração, sem amostras.

Instalação no computador, Git e criação do banco, passo a passo: [README.md](README.md).

---

## Requisitos

- Node.js 20 ou mais novo (testado no 22) e npm 10.
- Conta no Supabase e conta na Vercel (para produção).
- Docker Desktop: **opcional**, só para rodar o banco dentro do computador. Sem Docker, use o modo demonstração (README, passo 5).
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

## B. Produção

Um projeto no Supabase e dois projetos na Vercel (site e backoffice), todos publicando da branch `main`.

> **Ordem: primeiro o banco, depois a Vercel.** O site lê o banco durante o build.

### B1. Código no GitHub

Passo a passo no [README](README.md#repositório-git-configurar-pela-primeira-vez), seção "Repositório Git".

### B2. Banco no Supabase

Passo a passo no [README](README.md#parte-1-criar-o-banco-uma-vez), seção "Banco de dados no Supabase", parte 1.

| Arquivo | Para quê |
|---|---|
| `supabase/migrations/*.sql` | Esquema: tabelas, regras de acesso (RLS), funções e pastas de arquivos. Aplicado com `npx supabase db push --linked`. |
| `supabase/producao/01_configuracao.sql` | Configuração do evento, sem dados de exemplo. Rode uma vez no *SQL Editor*. |
| `supabase/seed.sql` | Só para o banco local (modo 3): dados de exemplo e login de demonstração. |

### B3. Dois projetos na Vercel

> **Sem domínio ainda?** Publique primeiro nos endereços `.vercel.app`, com `NEXT_PUBLIC_APP_ENV=homologacao`, e troque para o domínio depois. O passo a passo está no README, em [Plano de ambientes por fase](README.md#plano-de-ambientes-por-fase).

1. Em https://vercel.com, vá em *Add New › Project* e importe o repositório `smartsummit` **duas vezes**:

   | Projeto | Root Directory | Domínio |
   |---|---|---|
   | `smartsummit-site` | `apps/site` | `smartsummit.com.br` e `www.smartsummit.com.br` |
   | `smartsummit-admin` | `apps/admin` | `admin.smartsummit.com.br` |

   - A Vercel detecta o Next.js sozinha.
   - Em cada projeto, deixe ligado **"Include files outside of the Root Directory in the Build Step"**. O código compartilhado fica em `packages/shared`.

2. Em *Settings › Environment Variables* de cada projeto, cadastre as variáveis abaixo com o ambiente **Production** marcado:

   | Variável | Site | Backoffice |
   |---|---|---|
   | `NEXT_PUBLIC_APP_ENV` | `producao` | `producao` |
   | `NEXT_PUBLIC_SITE_URL` | `https://smartsummit.com.br` | o mesmo |
   | `NEXT_PUBLIC_ADMIN_URL` | `https://admin.smartsummit.com.br` | o mesmo |
   | `NEXT_PUBLIC_SUPABASE_URL` | Project URL | o mesmo |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Publishable key (`sb_publishable_…`) | a mesma |
   | `NEXT_PUBLIC_EVENT_ID` | `00000000-0000-4000-8001-0000000007eb` | o mesmo |
   | `NEXT_PUBLIC_DATA_AUDIENCE` | `public` | **não cadastrar** |
   | `SUPABASE_SERVICE_ROLE_KEY` | **nunca** | Secret key (`sb_secret_…`) |

   - Sem `NEXT_PUBLIC_APP_ENV=producao`, o site fica fora do Google e mostra a faixa "Homologação".
   - A Secret key nunca vai no projeto do site.

3. Faça o deploy dos dois projetos. Depois disso, todo `git push` na `main` publica sozinho.

4. Configure o DNS de `smartsummit.com.br` com os registros que a Vercel mostrar em *Settings › Domains*:
   - registro A ou ALIAS na raiz;
   - CNAME para `www` e para `admin`.

   O certificado HTTPS sai sozinho.

### B4. Conferência depois de subir

- [ ] O site abre. Ainda não aparecem palestrantes nem patrocinadores: eles surgem conforme o time cadastra e publica no backoffice.
- [ ] O site **é** indexado: o cabeçalho `X-Robots-Tag` não aparece no site. O backoffice continua com `noindex`.
- [ ] Sem login, o backoffice manda para `/login`. O seu login funciona.
- [ ] "Esqueci minha senha" envia o e-mail, e o link volta para criar a senha.
- [ ] Um convite em *Usuários* chega por e-mail, e o convidado cria a senha e entra.
- [ ] O formulário `/seja-palestrante` funciona sem login. O envio aparece em *Palestrantes* como "Cadastro recebido", com a foto.
- [ ] Confirmar um palestrante com foto gera as artes. Depois de aprovadas, elas aparecem no link público `/palestrante/<nome>`.
- [ ] Cupons gerados e marcados como "Já cadastrado na Sympla" mostram o cupom dos amigos no link público.
- [ ] Em *Palestras*, uma tag criada digitando é salva e funciona no filtro.
- [ ] A importação de uma planilha de pedidos da Sympla (XLSX ou CSV) funciona em *Vendas*.
- [ ] O formulário "Seja patrocinador" do site gera uma notificação no backoffice.
- [ ] Em *Edições do evento*, o link oficial da Sympla está correto.

Teste com cuidado: o que você cadastrar aparece no site. Apague os testes depois.

### B5. Atualizações e backup

- **Código:** o `git push` na `main` publica sozinho. Se der problema, abra *Deployments* na Vercel, escolha a versão anterior e use **⋯ › Promote to Production**.
- **Banco:** veja a [parte 2 do README](README.md#parte-2-mudanças-no-banco). O resumo:
  1. Baixe o backup em *Database › Backups*.
  2. Rode `npx supabase db push --linked`.
  3. Depois envie o código.
- **Backup:** o plano Pro faz um backup por dia e guarda por 7 dias, em *Database › Backups*. Com Docker instalado, também dá para fazer pelo terminal: `npx supabase db dump --data-only -f dados-AAAA-MM-DD.sql`.
- **Automático (opcional):** o arquivo `.github/workflows/supabase-migrations.yml` roda o `db push` sozinho quando uma migração nova chega na `main`. Para ligar:
  1. No GitHub, vá em *Settings › Environments* e crie o ambiente `producao`.
  2. Nele, cadastre os segredos `SUPABASE_PROJECT_ID` e `SUPABASE_DB_PASSWORD`.
  3. Em *Secrets and variables › Actions*, cadastre `SUPABASE_ACCESS_TOKEN`. O token é gerado em https://supabase.com/dashboard/account/tokens.

  Mesmo com a automação ligada, baixe o backup antes.

---

## Anexo: ambiente de homologação (opcional)

Para quando vocês quiserem testar num ambiente separado antes de publicar. Fica em `hml.smartsummit.com.br` e `admin-hml.smartsummit.com.br`, com um banco próprio.

1. **Banco:** crie um segundo projeto no Supabase, `smartsummit-hml`, seguindo a parte 1 do README. Há duas diferenças:
   - no item 5, rode `supabase/homologacao/01_dados_homologacao.sql`, que traz a configuração e uma amostra de cada funcionalidade;
   - no item 7, use `https://admin-hml.smartsummit.com.br` como Site URL. Nas Redirect URLs, coloque o endereço de `/login` e também `http://localhost:3001/login`.

   O projeto pode ficar numa organização Free. Ele pausa depois de 1 semana parado; para reativar, é só abrir o painel.
2. **Git:** crie a branch `develop`:
   ```bash
   git checkout -b develop && git push -u origin develop
   ```
   O trabalho do dia a dia vai para a `develop`. A `main` só recebe o que já foi testado, por pull request.
3. **Vercel:** em cada projeto, configure o domínio de homologação e as variáveis.
   - **Domínio:** em *Settings › Domains › Add*, coloque `hml.smartsummit.com.br` no site e `admin-hml.smartsummit.com.br` no backoffice, com "Git Branch" = `develop`.
   - **Variáveis:** repita as variáveis da tabela B3 com o ambiente **Preview** marcado e "Branch" = `develop`, usando:
     - `NEXT_PUBLIC_APP_ENV=homologacao`;
     - os endereços `hml.` e `admin-hml.`;
     - a URL e as chaves do projeto `smartsummit-hml`.

   **Nunca** coloque chaves de produção em Preview.
4. **DNS:** crie também os CNAMEs `hml` e `admin-hml`.
5. **Migrações:** aplique primeiro em homologação, teste e só depois em produção. Antes de cada `db push`, confira em qual banco o CLI está ligado:
   ```bash
   npx supabase link --project-ref <ID-hml>    # testa
   npx supabase db push --linked
   npx supabase link --project-ref <ID-prod>   # publica
   npx supabase db push --linked
   ```
   O workflow do GitHub já aplica a `develop` em homologação, se você criar no GitHub o ambiente `homologacao` com os segredos do projeto `smartsummit-hml`.

---

## Segurança, em resumo

- A secret key (`SUPABASE_SERVICE_ROLE_KEY`) só existe no projeto do backoffice, sem `NEXT_PUBLIC_`. Ela é usada apenas na rota de convite.
- Visitantes do site leem só views públicas, sem CPF, e-mail, telefone, valores ou cortesias.
- O formulário público só grava, por funções do banco.
- Todas as tabelas têm RLS, com a regra "mesma edição do usuário + permissão do módulo".
- O backoffice não é indexado (`X-Robots-Tag: noindex`) e exige login, exceto em `/login` e `/seja-palestrante`.
