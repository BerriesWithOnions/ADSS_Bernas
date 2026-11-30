# ADSS — Autentificador de Galeria de Arte

Projeto acadêmico da disciplina de Análise e Desenvolvimento de Sistemas de Software da Universidade Estadual de Maringá (UEM). A entrega implementa o **UC-03 — Registrar obra** e as operações de consulta, edição e exclusão lógica do acervo.

## Como funciona o registro

Um artista ou uma galeria seleciona seu usuário de demonstração, preenche os dados da obra e envia as imagens e a prova de titularidade. A interface envia o formulário à API pelo endpoint `POST /obras`.

O backend valida o perfil do ator, a titularidade, os dados da obra e os arquivos. Em seguida, calcula os hashes SHA-256, verifica obras semelhantes e envia os anexos ao Supabase Storage. A função PostgreSQL `registrar_obra_uc03` grava a obra, os metadados dos arquivos e o evento de auditoria do registro na mesma transação.

Em caso de sucesso, a API responde com HTTP `201` e devolve `id`, `protocolo`, `hashRegistro`, `status` e `alertas`. O protocolo segue o formato `REG-AAAA-NNNNNN`. O registro inicia com status `PENDENTE`, pois a confirmação em blockchain é simulada.

- **Duplicidade:** um hash de conteúdo já registrado gera HTTP `409`.
- **Semelhança:** uma obra do mesmo artista com título normalizado semelhante pode gerar um alerta no retorno do cadastro.
- **Titularidade:** um artista registra obras de sua autoria. Uma galeria pode registrar em nome de um artista. A prova de titularidade é obrigatória.

## Tecnologias

| Área | Tecnologias |
|---|---|
| API REST | Node.js, NestJS e TypeScript |
| Validação | `ValidationPipe`, `class-validator` e `class-transformer` |
| Banco de dados | PostgreSQL no Supabase, SQL e PL/pgSQL |
| Arquivos e integridade | Multer, Supabase Storage e SHA-256 |
| Interface web | React, React Router, Vite e CSS |
| Testes do backend | Jest, `@nestjs/testing` e Supertest |
| Verificações do frontend | Oxlint e build do Vite |
| Documentação | Markdown e diagramas Mermaid |

## Estrutura do repositório

| Diretório | Conteúdo |
|---|---|
| `backend/src/` | API, regras de obras, arquivos, hash, titularidade, permissões e auditoria |
| `backend/test/` | Testes e2e dos endpoints e implementação do Supabase em memória |
| `frontend/src/` | Páginas, componentes, seletor de ator e comunicação com a API |
| `database/` | Esquema PostgreSQL, migrações e usuários de demonstração |
| `docs/` | Regras de negócio, requisitos, casos de uso e diagramas |
| `implementacao_UC/` | Material de planejamento da implementação |

## Executar localmente

São necessários Git, Node.js 24 com npm e um projeto no Supabase. Os comandos abaixo usam PowerShell e partem da raiz do repositório.

### 1. Preparar o Supabase

Para um **banco novo**, execute os arquivos no SQL Editor nesta ordem:

1. `database/schema.sql`
2. `database/migrations/002_sprint2_obras_auditoria.sql`
3. `database/migrations/20261120_at51_uuid_protocolo.sql`
4. `database/migrations/20261121_at55_filtros_obra.sql`
5. `database/migrations/20261123_at62_auditoria_imutavel.sql`
6. `database/migrations/20261130_registrar_obra_uc03.sql`
7. `database/seed.sql`

Em **Storage**, crie o bucket `obras`. Se estiver usando o banco compartilhado da equipe, confira com ela quais migrações já foram aplicadas. Para verificar se a função usada pelo cadastro está instalada:

```sql
SELECT to_regprocedure('public.registrar_obra_uc03(jsonb,jsonb)');
```

O resultado esperado é `registrar_obra_uc03(jsonb,jsonb)`.

### 2. Iniciar o backend

Na primeira configuração, crie o arquivo local de variáveis:

```powershell
cd backend
Copy-Item .env.example .env
```

Preencha `backend/.env` com os valores do projeto:

```dotenv
SUPABASE_URL=https://SEU-PROJETO.supabase.co
SUPABASE_SECRET_KEY=SUA_CHAVE_PRIVADA
SUPABASE_BUCKET=obras
PORT=3000
FRONTEND_ORIGIN=http://localhost:5173
```

A chave privada deve ficar exclusivamente no backend. Mantenha o `.env` fora do Git.

```powershell
npm ci
npm run start:dev
```

Abra `http://localhost:3000/health/db` para verificar a conexão da API com o banco.

### 3. Iniciar o frontend

Abra um segundo terminal na raiz do repositório:

```powershell
cd frontend
Copy-Item .env.example .env
npm ci
npm run dev
```

Use `VITE_API_URL=http://localhost:3000` em `frontend/.env`. Abra o endereço exibido pelo Vite. Se ele usar outra porta, ajuste `FRONTEND_ORIGIN` no backend e reinicie a API.

### 4. Experimentar o fluxo

1. Selecione **Marina Alves** como ator de demonstração.
2. Abra **Registrar obra**. Para testar com a própria artista como titular, use `00000000-0000-4000-8000-000000000001` em `artistaId` e `titularId`.
3. Preencha título, técnica, dimensões e data de criação. Anexe pelo menos uma imagem e uma prova de titularidade.
4. Envie o formulário e confira o protocolo. Abra a obra na lista para consultar os arquivos e o histórico.
5. Para testar duplicidade, repita o registro com os mesmos dados e arquivos. A API deve responder com HTTP `409`.

O seletor representa os usuários de `database/seed.sql` e envia o ID escolhido no cabeçalho `X-User-Id`. Esse mecanismo serve à demonstração acadêmica e não autentica a identidade do usuário.

## Endpoints

| Método | Rota | Comportamento |
|---|---|---|
| `POST` | `/obras` | Registra a obra com imagens e prova de titularidade. Retorna `201` com o protocolo. |
| `GET` | `/obras` | Lista obras e aceita os filtros `artistaId`, `titulo` e `status`. |
| `GET` | `/obras/:id` | Consulta a obra, os arquivos vinculados e os eventos de auditoria. |
| `GET` | `/obras/:id/imagem` | Retorna a imagem da obra quando disponível. |
| `PATCH` | `/obras/:id` | Atualiza os dados permitidos. A edição exige o ator que registrou a obra. |
| `DELETE` | `/obras/:id` | Faz a exclusão lógica e retorna `204` sem corpo. |
| `GET` | `/health/db` | Verifica a conexão do backend com o banco. |

O `POST /obras` recebe `multipart/form-data`. Os campos de texto são `titulo`, `artistaId`, `titularId`, `tecnica`, `alturaCm`, `larguraCm`, `profundidadeCm` e `dataCriacao`. O campo `imagens` aceita de 1 a 10 imagens JPG ou PNG. O campo `provaTitularidade` recebe um arquivo JPG, PNG ou PDF. O limite é de 10 MiB por arquivo.

As rotas de escrita exigem um ator com perfil `ARTISTA` ou `GALERIA`. Entre as respostas de erro estão `400` para dados inválidos, `403` para falha de permissão, `404` para obra ausente, `409` para duplicidade e `422` para falha na comprovação de titularidade.

## Auditoria e exclusão

O registro grava um evento `REGISTRAR`. A edição registra `EDITAR` quando há alteração. A trilha de auditoria possui proteção contra atualização e exclusão de eventos.

Na versão atual, o `DELETE /obras/:id` preenche `excluida_em`. A obra sai das consultas de obras ativas e permanece no banco. A integração desse endpoint com o evento `EXCLUIR` continua pendente.

## Testes e build

Na raiz, com as dependências instaladas:

```powershell
npm --prefix backend run build
npm --prefix backend test -- --runInBand
npm --prefix backend run test:e2e -- --runInBand
npm --prefix frontend run lint
npm --prefix frontend run build
```

Os testes unitários verificam regras e serviços. Os testes e2e exercitam os endpoints HTTP com o Supabase simulado. Para validar credenciais, migrações e Storage do ambiente, execute também o fluxo de cadastro pela interface.

## Documentação e colaboração

- [Visão geral](docs/01-geral.md)
- [Regras de negócio](docs/02-regras_negocio.md)
- [Requisitos funcionais](docs/03-requisitos_funcionais.md)
- [Requisitos não funcionais](docs/04-requisitos_nao_funcionais.md)
- [Casos de uso](docs/05-casos_de_uso.md)
- [Diagramas de classes e sequência do UC-03](docs/diagramas/uc03.md)
- [Descrição da implementação do caso de uso](implementacao_caso_de_uso.md)

As tarefas são acompanhadas no Jira. Cada alteração entra por pull request na `dev`; a versão de entrega é integrada à `main`.