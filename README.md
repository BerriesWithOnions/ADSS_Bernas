# ADSS — Autentificador de Galeria de Arte (UC-03 Registrar obra)

Projeto acadêmico da disciplina Análise e Desenvolvimento de Sistemas de Software (ADSS), da Universidade Estadual de Maringá (UEM). Esta entrega tem como objetivo implementar o caso de uso **UC-03 — Registrar obra**, com interface web em React, API REST em NestJS e banco PostgreSQL no Supabase.

## O que está implementado

- **Registrar obra**: formulário com upload de imagens e prova de titularidade. Existem serviços de apoio para hash, arquivos, titularidade, semelhança e auditoria, mas a rota `POST /obras` não está conectada nesta versão.
- **Listar e filtrar obras** (`GET /obras`) e **consultar uma obra** com arquivos e eventos (`GET /obras/:id`).
- **Editar obra** (`PATCH /obras/:id`) e **excluir obra** (`DELETE /obras/:id`, exclusão lógica).
- **Controle de permissão** por cabeçalho `X-User-Id`: os perfis `ARTISTA` e `GALERIA` podem editar e excluir; a edição também exige que o ator seja quem registrou a obra.
- **Seletor de ator** na interface, com os usuários de `database/seed.sql`.

> **Limites importantes:** o seletor de ator não é login. O ID é escolhido no navegador, só para demonstração, e qualquer cliente HTTP pode enviar um `X-User-Id` falso. A chave `SUPABASE_SECRET_KEY` é exclusiva do backend: nunca a coloque no Git nem em variáveis `VITE_*`. Blockchain e armazenamento descentralizado são simulados: o evento fica com status `PENDENTE`.

## Tecnologias

| Camada | Tecnologia |
|---|---|
| Interface | React + Vite |
| API | NestJS + TypeScript |
| Banco e arquivos | PostgreSQL e Storage do Supabase |
| Testes | Jest (backend), lint e build (frontend) |
| Diagramas | Mermaid |

## Estrutura

```text
.
├── backend/               # API NestJS
│   └── src/
│       ├── obras/         # controllers e services de obras
│       ├── arquivos/      # upload e regras de arquivos
│       ├── auditoria/     # registro de eventos
│       ├── hash/          # SHA-256 do conteúdo
│       ├── common/guards/ # PermissaoGuard (X-User-Id)
│       └── supabase/      # conexão com o banco
├── frontend/              # Interface React/Vite
├── database/              # schema.sql, seed.sql e migrations/
├── docs/                  # requisitos, regras e diagramas
└── implementacao_caso_de_uso.md
```

## 1. Pré-requisitos

- Git
- Node.js 24 LTS e npm
- Um projeto no [Supabase](https://supabase.com/) com acesso ao SQL Editor

## 2. Preparar o banco (Supabase)

1. Crie um projeto no Supabase e abra o **SQL Editor**.
2. Execute `database/schema.sql`.
3. Execute as migrações de `database/migrations/` em ordem de data/nome.
4. Execute `database/seed.sql` para cadastrar os usuários de teste.
5. Crie um **bucket** de Storage com o nome `obras`.
6. Anote a URL do projeto e a chave `secret` (Settings → API).

Confira os usuários:

```sql
SELECT id, nome, email, perfil FROM public.usuario ORDER BY perfil, nome;
```

## 3. Executar o backend

```bash
cd backend
cp .env.example .env
```

Preencha o `backend/.env`:

```env
SUPABASE_URL=https://SEU-PROJETO.supabase.co
SUPABASE_SECRET_KEY=SUA_CHAVE_PRIVADA
SUPABASE_BUCKET=obras
PORT=3000
FRONTEND_URL=http://localhost:5173
```

Instale e inicie:

```bash
npm install
npm run start:dev
```

A API fica em `http://localhost:3000`. Para checar a conexão com o banco, abra `http://localhost:3000/health/db`.

## 4. Executar o frontend

Em outro terminal:

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

O `frontend/.env` tem uma única variável, `VITE_API_URL=http://localhost:3000`. Abra o endereço mostrado pelo Vite (normalmente `http://localhost:5173`).

## 5. Como usar

1. No topo da tela, escolha o **ator de demonstração**. Marina Alves, Rafael Duarte e Galeria Horizonte (perfis `ARTISTA` e `GALERIA`) podem editar (somente obras que registraram) e excluir; os demais recebem erro 403 nessas ações.
2. **Obras**: lista as obras e filtra por título. Clique em uma obra para ver detalhes, arquivos e histórico de auditoria.
3. **Registrar obra (interface; envio pendente nesta versão)**: preencha título, IDs do artista e do titular (UUIDs do seed), técnica, dimensões e data de criação; anexe imagens e a prova de titularidade.
4. **Editar / Excluir**: na página da obra. A exclusão é lógica: a obra some das listas, mas continua no banco.

## 6. API

| Método | Rota | Permissão | Resposta de sucesso |
|---|---|---|---|
| `POST` (previsto) | `/obras` | Artista ou Galeria | 201 após integração |
| `GET` | `/obras` | livre | lista (filtros `artistaId`, `titulo`, `status`) |
| `GET` | `/obras/:id` | livre | obra com arquivos e eventos |
| `PATCH` | `/obras/:id` | Artista ou Galeria que registrou a obra | resumo da atualização |
| `DELETE` | `/obras/:id` | Artista ou Galeria | `204`, sem corpo |
| `GET` | `/health/db` | livre | estado da conexão com o banco |

A interface envia `X-User-Id` quando há um ator selecionado. As rotas GET não exigem esse cabeçalho.

**Registro (`POST /obras`, contrato previsto)** usa `multipart/form-data`:

- campos de texto: `titulo`, `artistaId`, `titularId`, `tecnica`, `alturaCm`, `larguraCm`, `profundidadeCm`, `dataCriacao` (AAAA-MM-DD);
- arquivos `imagens`: de 1 a 10, JPG ou PNG;
- arquivo `provaTitularidade`: um, JPG, PNG ou PDF;
- limite de 10 MB por arquivo; o conteúdo é conferido além do tipo informado.

**Edição:** aceita JSON com título, técnica, dimensões e data de criação. O hash é recalculado quando há mudanças, o status volta a `PENDENTE` e um evento `EDITAR` é inserido. `artistaId` e `titularId` não podem ser alterados (regra RN-011; mudar o titular seria transferência).

**Erros previstos e implementados (conforme a rota):**

| Código | Quando |
|---|---|
| `400` | campo faltando ou inválido, ID que não é UUID, arquivo inválido |
| `403` | `X-User-Id` ausente, inválido, de usuário inexistente ou de perfil sem permissão |
| `404` | obra não encontrada ou já excluída |
| `409` | obra já registrada (mesmo hash de conteúdo) |
| `422` | titularidade não comprovada (serviço de apoio ao registro) |
| `500` | falha interna |
| `503` | falha na consulta de saúde do banco |

## 7. Testes

```bash
cd backend
npm run build
npm test
npm run test:e2e

cd ../frontend
npm run build
npm run lint
```

Os testes de integração usam uma implementação do Supabase em memória; não comprovam a integração com o serviço real.

## 8. Fluxo de trabalho no Git

Cada tarefa do Jira vira uma branch (por exemplo `at-77-readme-docs`), criada a partir da `dev`. O merge vai sempre de baixo para cima: **tarefa → `dev` → `main`**, por pull request. Antes de commitar, confira com `git status` que nenhum `.env` foi adicionado.

## 9. Documentação

- [Visão geral](docs/01-geral.md), [regras de negócio](docs/02-regras_negocio.md), [requisitos funcionais](docs/03-requisitos_funcionais.md), [requisitos não funcionais](docs/04-requisitos_nao_funcionais.md) e [casos de uso](docs/05-casos_de_uso.md).
- [Estado da implementação](docs/06-estado_implementacao.md).
- [Diagramas de classes e de sequência](docs/diagramas/uc03.md) (Mermaid).
- Descrição do UC-03: `implementacao_caso_de_uso.md`.

## 10. Segurança e observações

- `X-User-Id` identifica um ator de teste, não autentica ninguém.
- As políticas de acesso (RLS) do Supabase devem ser revisadas antes de qualquer uso real.
- A interface mostra metadados dos arquivos (nome, tipo, tamanho e hash); não gera links públicos de download.
- O registro de auditoria é apenas de inserção: eventos não são alterados.

## 11. Pendências identificadas nesta versão

- Integrar a rota POST aos serviços de registro, arquivos, titularidade, semelhança e auditoria.
- Integrar a auditoria à exclusão lógica e revisar a regra de autorização da exclusão.
- Ativar e verificar a validação dos DTOs: `main.ts` importa `ValidationPipe`, mas não o configura.
- Conferir a injeção de dependências em `AppModule` (providers repetidos e dependências de titularidade/auditoria).
- Executar build e testes antes do merge final.