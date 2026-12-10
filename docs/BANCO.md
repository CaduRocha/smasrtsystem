# Banco de dados · avaliação e modelo (Supabase / Postgres)

Arquivo do esquema: `supabase/migrations/20261209000000_init.sql`.
Dados iniciais, gerados por `npm run db:seed-sql` a partir dos mesmos dados de exemplo do app:
- `supabase/seed.sql`: local, com login de demonstração.
- `supabase/homologacao/01_dados_homologacao.sql`: configuração + 1 amostra de cada.
- `supabase/producao/01_configuracao.sql`: só a configuração do PRD.

Migrações: `20261209000000_init.sql` (esquema), `20261210000000_tags_palestras.sql` (tags da palestra) e `20261210190000_permissoes_api.sql` (GRANTs explícitos para a API: desde 30/05/2026 o Supabase não expõe mais tabelas novas automaticamente). Passo a passo dos ambientes em `DEPLOY.md`.

## 1. O que foi avaliado e o que mudou

| Ponto do protótipo | Risco em produção | Como ficou |
|---|---|---|
| Dados em memória, separados por app | Nada era gravado; site e backoffice não se falavam | Os dois apps usam o mesmo Supabase. Com as variáveis do Supabase, `db` passa a ser o `SupabaseDataSource`; sem elas, continua o protótipo em memória. As telas não mudaram. |
| IDs de texto (`sp_1`, `ev_2027`) | Incompatível com UUID e com chaves estrangeiras | Seed com UUIDs fixos (`00000000-0000-4000-8…`). O mesmo ID vale no app e no banco. |
| Login simulado (senha fixa) | Qualquer um entraria | Supabase Auth (e-mail e senha), recuperação de senha e convite. Middleware exige login no backoffice, exceto `/login` e `/seja-palestrante`. Cadastro aberto desligado: acesso só por convite. |
| Permissões só na interface | Burlável pela API | RLS em todas as tabelas. Regra padrão: mesma edição do usuário (`current_event_id()`) + ação permitida no módulo (`can(módulo, ação)`, lida de `roles.permissions`). |
| Site lendo a tabela de palestrantes inteira | Vazaria CPF, e-mail, telefone e cupom de cortesia | O site (anon) não lê `speakers` nem `sponsors`. Lê as views `public_speakers` (só confirmados, só artes aprovadas, só o cupom dos amigos já ativo na Sympla) e `public_sponsors` (só publicados, sem CNPJ, contato e valor). As views são só leitura. |
| Formulário público gravando direto | Exigiria dar leitura de palestrantes ao visitante (checagem de duplicidade) | Função `submit_speaker_application`: valida no servidor, checa duplicidade por e-mail/CPF e grava, sem dar leitura nenhuma. O anon só pode enviar foto para `speaker-photos/applications/`. |
| "Seja patrocinador" não enviava nada | Pedido perdido | Função `submit_lead`: grava em `leads` e cria uma notificação para a equipe da edição. |
| Fotos e artes como links temporários do navegador | Sumiam ao recarregar | Supabase Storage: `speaker-photos`, `speaker-art`, `sponsor-logos` (públicos) e `sponsor-files` (privado, link assinado de 1 h para contratos e manuais). |
| Importação de planilha simulada | Não lia o arquivo | Lê XLSX (primeira aba) e CSV de verdade, sugere o mapeamento das colunas (inclui a exportação da Sympla) e registra a importação com os totais reais. O "arquivo de exemplo" só aparece no protótipo. |
| Conflito de palco só validado na tela | Duas pessoas editando ao mesmo tempo | Restrição no banco: duas sessões não canceladas não podem se sobrepor no mesmo palco (`sessions_no_overlap`). |
| Histórico de status do palestrante (PRD 7.2) | Não existia | Trigger grava `speaker_status_history` (de, para, quem, quando). |
| Datas "fixas" do protótipo (`TODAY = 2026-12-02`) | Prazos e gráficos parados no tempo | `TODAY` é a data real (horário de Brasília). |

## 2. Tabelas

| Tabela | Uso | Observações |
|---|---|---|
| `events` | Edições | `slug` único. |
| `roles` | Perfis de acesso | `permissions` jsonb: `{ "palestrantes": ["ver","criar",…] }`. 5 perfis do PRD no seed. |
| `profiles` | Usuários do backoffice | `auth_user_id` liga ao Supabase Auth pelo e-mail (trigger). Um usuário, uma edição. |
| `tracks`, `stages` | Território/Trilha, palcos | Nome único por edição. |
| `speakers` | Palestrantes | E-mail único por edição. `assets` (artes) e `coupons` (cupons Sympla) em jsonb. |
| `speaker_status_history` | Histórico do funil | Preenchido por trigger. |
| `talks`, `talk_speakers` | Palestras e participantes | `talk_speakers` com papel (principal, palestrante, moderador) e ordem. |
| `sessions` | Programação | Sem sobreposição no mesmo palco (exclusion constraint). |
| `sponsor_categories`, `sponsors` | Cotas e patrocinadores | `files` e `history` em jsonb; `logo_url` para o logo enviado. |
| `ticket_categories`, `ticket_imports`, `ticket_sales` | Ingressos e importação Sympla | `order_code` único por edição (chave da importação). |
| `booths` | Camarotes | Código único por edição. 8 no seed (A1–A4, B1–B4). |
| `tasks`, `notifications` | Operação | |
| `leads` | Pedidos do "Seja patrocinador" | Só a equipe lê. |
| `activity_logs` | Logs de operações | Criada para a fase de auditoria (ainda sem gravação automática). |

Funções: `current_profile()`, `current_event_id()`, `can(módulo, ação)`, `touch_last_access()`, `submit_speaker_application(jsonb)`, `submit_lead(jsonb)`.

## 3. Testes feitos

Rodados com Postgres embutido (PGlite), simulando `auth` e `storage` do Supabase:
- Migração e seed aplicam sem erro.
- Visitante (anon): 0 linhas em `speakers`; a view pública não tem CPF; tentar alterar a view é negado; lê palestras e sessões publicadas.
- Formulário público: cria o cadastro e, no reenvio com o mesmo e-mail em outra caixa, não duplica.
- Usuário logado da edição: lê e grava conforme o perfil. Usuário sem perfil: 0 linhas.
- Sessão sobreposta no mesmo palco: recusada pelo banco.
- Ida e volta do mapeamento app ↔ banco em todas as tabelas, sem campo perdido.

Não testado aqui (precisa de um Supabase rodando): o fluxo completo pelo navegador com Auth, Storage e PostgREST reais. O checklist do `DEPLOY.md` cobre isso.

## 4. Pendências conhecidas (próximas versões)

1. **Logs de auditoria** (`activity_logs`): tabela pronta, falta gravar por trigger nas tabelas sensíveis.
2. **Imagem e logo da edição**: o upload na tela "Edições do evento" ainda não grava.
3. **E-mail para o comercial** nos pedidos de patrocínio: hoje vira notificação no backoffice; falta definir o e-mail (PRD, ponto em aberto 1).
4. **Tema por usuário no banco** (`profiles.theme`): a coluna existe; o app ainda guarda no navegador.
5. **Artes geradas** ficam desenhadas no navegador a partir da foto (não são salvas no Storage). Funciona no backoffice e no link público; se for preciso um arquivo fixo para outra ferramenta, criar um job que gere e salve o PNG.
6. **Foto do formulário público** fica num bucket público com nome aleatório (necessário para o site e as artes). Se a curadoria exigir sigilo antes da aprovação, mover para bucket privado e copiar na aprovação.
