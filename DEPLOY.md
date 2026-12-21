# Como subir o SmartSummit (localhost e produção)

Um app Next.js (o backoffice) e um banco Supabase. O site oficial do evento é o WordPress em https://www.smartsummit.com.br: o site em Next saiu deste projeto.

| App | Pasta | Produção | Local |
|---|---|---|---|
| Backoffice (inclui as páginas públicas "Cadastro de Palestrante" e o link do palestrante) | `apps/admin` | https://admin.smartsummit.com.br | http://localhost:3001 |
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

- O backoffice abre em http://localhost:3001.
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
   cp apps/admin/.env.example apps/admin/.env.local
   ```
   - Cole a publishable key (`NEXT_PUBLIC_SUPABASE_ANON_KEY`).
   - Cole a secret key (`SUPABASE_SERVICE_ROLE_KEY`).
   - A URL local já vem preenchida: `http://127.0.0.1:54321`.
4. Rode o app:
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

Um projeto no Supabase e um projeto na Vercel (backoffice), publicando da branch `main`.

> **Ordem: primeiro o banco, depois a Vercel.**

### B1. Código no GitHub

Passo a passo no [README](README.md#repositório-git-configurar-pela-primeira-vez), seção "Repositório Git".

### B2. Banco no Supabase

Passo a passo no [README](README.md#parte-1-criar-o-banco-uma-vez), seção "Banco de dados no Supabase", parte 1.

| Arquivo | Para quê |
|---|---|
| `supabase/migrations/*.sql` | Esquema: tabelas, regras de acesso (RLS), funções e pastas de arquivos. Aplicado com `npx supabase db push --linked`. |
| `supabase/producao/01_configuracao.sql` | Configuração do evento, sem dados de exemplo. Rode uma vez no *SQL Editor*. |
| `supabase/seed.sql` | Só para o banco local (modo 3): dados de exemplo e login de demonstração. |

### B3. Projeto na Vercel

> **Sem domínio ainda?** Publique primeiro nos endereços `.vercel.app`, com `NEXT_PUBLIC_APP_ENV=homologacao`, e troque para o domínio depois. O passo a passo está no README, em [Plano de ambientes por fase](README.md#plano-de-ambientes-por-fase).

1. Em https://vercel.com, vá em *Add New › Project* e importe o repositório `smartsummit`:

   | Projeto | Root Directory | Domínio |
   |---|---|---|
   | `smartsummit-admin` | `apps/admin` | `admin.smartsummit.com.br` |

   - A Vercel detecta o Next.js sozinha.
   - Deixe ligado **"Include files outside of the Root Directory in the Build Step"**. O código compartilhado fica em `packages/shared`.

2. Em *Settings › Environment Variables*, cadastre as variáveis abaixo com o ambiente **Production** marcado:

   | Variável | Valor |
   |---|---|
   | `NEXT_PUBLIC_APP_ENV` | `producao` |
   | `NEXT_PUBLIC_ADMIN_URL` | `https://admin.smartsummit.com.br` |
   | `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Publishable key (`sb_publishable_…`) |
   | `NEXT_PUBLIC_EVENT_ID` | `00000000-0000-4000-8001-0000000007eb` |
   | `SUPABASE_SERVICE_ROLE_KEY` | Secret key (`sb_secret_…`) |
   | `SYMPLA_TOKEN` | Token da API da Sympla (Minha Conta > Integrações). Usado na sincronização de Vendas de ingressos |

   - `NEXT_PUBLIC_SITE_URL` e `NEXT_PUBLIC_DATA_AUDIENCE` não são mais usadas: os links de "site" vão sempre para https://www.smartsummit.com.br.
   - Sem `NEXT_PUBLIC_APP_ENV=producao`, aparece a faixa "Homologação".

3. Faça o deploy. Depois disso, todo `git push` na `main` publica sozinho.

4. Configure o DNS de `smartsummit.com.br` com o registro que a Vercel mostrar em *Settings › Domains*: um CNAME para `admin`. A raiz e o `www` continuam apontando para o WordPress.

   O certificado HTTPS sai sozinho.

### B4. Conferência depois de subir

- [ ] Sem login, o backoffice manda para `/login`. O seu login funciona.
- [ ] "Esqueci minha senha" envia o e-mail, e o link volta para criar a senha.
- [ ] Um convite em *Usuários* chega por e-mail, e o convidado cria a senha e entra.
- [ ] O formulário `/seja-palestrante` funciona sem login. O envio aparece em *Palestrantes* como "Cadastro recebido", com a foto.
- [ ] Confirmar um palestrante com foto gera as artes. Elas aparecem no link público `https://admin.smartsummit.com.br/palestrante/<nome>`, que abre sem login e não tem nenhum link para o painel.
- [ ] Cupons gerados e marcados como "Já cadastrado na Sympla" mostram o cupom dos amigos no link público.
- [ ] Em *Palestras*, uma tag criada digitando é salva e funciona no filtro.
- [ ] A importação de uma planilha de pedidos da Sympla (XLSX ou CSV) funciona em *Vendas*.
- [ ] Em *Edições do evento*, o link oficial da Sympla está correto.

Teste com cuidado: o que você cadastrar fica no banco real. Apague os testes depois.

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

Para quando vocês quiserem testar num ambiente separado antes de publicar. Fica em `admin-hml.smartsummit.com.br`, com um banco próprio.

1. **Banco:** crie um segundo projeto no Supabase, `smartsummit-hml`, seguindo a parte 1 do README. Há duas diferenças:
   - no item 5, rode `supabase/homologacao/01_dados_homologacao.sql`, que traz a configuração e uma amostra de cada funcionalidade;
   - no item 7, use `https://admin-hml.smartsummit.com.br` como Site URL. Nas Redirect URLs, coloque o endereço de `/login` e também `http://localhost:3001/login`.

   O projeto pode ficar numa organização Free. Ele pausa depois de 1 semana parado; para reativar, é só abrir o painel.
2. **Git:** crie a branch `develop`:
   ```bash
   git checkout -b develop && git push -u origin develop
   ```
   O trabalho do dia a dia vai para a `develop`. A `main` só recebe o que já foi testado, por pull request.
3. **Vercel:** configure o domínio de homologação e as variáveis.
   - **Domínio:** em *Settings › Domains › Add*, coloque `admin-hml.smartsummit.com.br`, com "Git Branch" = `develop`.
   - **Variáveis:** repita as variáveis da tabela B3 com o ambiente **Preview** marcado e "Branch" = `develop`, usando:
     - `NEXT_PUBLIC_APP_ENV=homologacao`;
     - o endereço `admin-hml.`;
     - a URL e as chaves do projeto `smartsummit-hml`.

   **Nunca** coloque chaves de produção em Preview.
4. **DNS:** crie também o CNAME `admin-hml`.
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

- A secret key (`SUPABASE_SERVICE_ROLE_KEY`) só existe no servidor do backoffice, sem `NEXT_PUBLIC_`. Ela é usada apenas na rota de convite.
- O link público do palestrante lê só views públicas, sem CPF, e-mail, telefone, valores ou cortesias.
- O formulário público só grava, por funções do banco.
- Todas as tabelas têm RLS, com a regra "mesma edição do usuário + permissão do módulo".
- O backoffice não é indexado (`X-Robots-Tag: noindex`) e exige login, exceto em `/login`, `/seja-palestrante` e `/palestrante/...`.
