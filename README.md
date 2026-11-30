# ADSS — Autentificador de Galeria de Arte (UC-03)

Projeto acadêmico da disciplina Análise e Desenvolvimento de Sistemas de Software (ADSS), da Universidade Estadual de Maringá (UEM). Esta versão implementa partes do UC-03 — Registrar obra — com frontend React/Vite, API NestJS e banco PostgreSQL no Supabase.

## Funcionalidades disponíveis no repositório

- API para listar obras, consultar uma obra e realizar exclusão lógica.
- Consulta detalhada com dados da obra, arquivos relacionados e eventos de auditoria.
- Interface web para listar e filtrar obras e abrir seus detalhes.
- Seletor de ator de teste baseado nos usuários definidos em `database/seed.sql`.
- Envio do identificador selecionado no cabeçalho HTTP `X-User-Id`.
- Hash de conteúdo e regras de autorização implementadas no backend, conforme os serviços existentes.

> **Limites importantes:** o seletor de ator não é login nem autenticação. O identificador é escolhido no navegador para fins de demonstração acadêmica. Não coloque credenciais secretas do Supabase no frontend. Os arquivos são exibidos como metadados e hashes; a interface não gera links assinados de download. Recursos ainda não implementados no backend não devem ser considerados disponíveis apenas porque aparecem nos documentos de planejamento.

## Tecnologias

- Frontend: React 19 + Vite.
- Backend: NestJS + TypeScript.
- Banco de dados: PostgreSQL via Supabase.
- Arquivos: estrutura de metadados em `arquivo_obra`; armazenamento no Supabase Storage deve estar configurado conforme a implementação de upload do grupo.
- Diagramas: Mermaid.

## Estrutura

```text
.
├── backend/                 # API NestJS
├── frontend/                # Interface React/Vite
├── database/
│   ├── schema.sql           # tabelas e relacionamentos
│   ├── seed.sql             # usuários para teste
│   └── migrations/          # migrações incrementais
├── docs/                    # requisitos e diagramas
│   └── diagramas/
└── implementacao_caso_de_uso.md
```

## 1. Pré-requisitos

- Git.
- Node.js compatível com as versões declaradas nos `package.json` (recomenda-se Node.js 22 LTS ou superior compatível com Vite 8).
- npm.
- Projeto no Supabase com acesso ao SQL Editor e às configurações de API.

## 2. Preparar o banco Supabase

1. Crie um projeto no [Supabase](https://supabase.com/).
2. Abra o **SQL Editor** do projeto.
3. Execute `database/schema.sql`.
4. Execute `database/seed.sql` para cadastrar os usuários de demonstração.
5. Confira os usuários com:

```sql
SELECT id, nome, email, perfil FROM public.usuario ORDER BY id;
```

6. Copie a URL do projeto e a chave `secret`/service role para configurar o backend. Essa chave é privada: não a envie ao Git e nunca a coloque em variáveis `VITE_*`.

Se o banco já tiver tabelas e dados, faça backup e confira o estado antes de executar novamente scripts SQL. As instruções SQL devem ser aplicadas no projeto Supabase correto.

## 3. Configurar e executar o backend

Em um terminal, a partir da raiz do repositório:

```bash
cd backend
cp .env.example .env
```

Edite `backend/.env` e informe os valores reais:

```env
SUPABASE_URL=https://SEU-PROJETO.supabase.co
SUPABASE_SECRET_KEY=SUA_CHAVE_PRIVADA_DO_SUPABASE
PORT=3000
FRONTEND_URL=http://localhost:5173
```

Instale as dependências e inicie a API:

```bash
npm ci
npm run start:dev
```

A API ficará disponível em `http://localhost:3000`. Para verificar se o servidor iniciou, consulte o endpoint de saúde já existente no backend, se habilitado na versão atual.

## 4. Configurar e executar o frontend

Abra outro terminal na raiz do repositório:

```bash
cd frontend
cp .env.example .env
```

O conteúdo padrão de `frontend/.env` é:

```env
VITE_API_URL=http://localhost:3000
```

Instale as dependências e inicie o Vite:

```bash
npm ci
npm run dev
```

Abra no navegador o endereço informado pelo Vite, normalmente `http://localhost:5173`.

## 5. Como testar as ATs 65 e 69

### AT-65 — Seletor de ator

1. Abra a aplicação web.
2. No campo **Ator de teste**, selecione um usuário.
3. O frontend guarda a escolha no `localStorage` do navegador.
4. As chamadas à API enviam o ID escolhido no cabeçalho `X-User-Id`.
5. Para confirmar, abra as ferramentas do navegador (F12) → **Network/Rede** → selecione uma chamada `/obras` → **Request Headers/Cabeçalhos da requisição** e confira `X-User-Id`.
6. Selecione Marina Alves, Rafael Duarte ou Galeria Horizonte para usar os perfis `ARTISTA` e `GALERIA`. O guard atual permite esses dois perfis para rotas protegidas. Os demais usuários existem no seed para testar respostas de acesso negado nas rotas que usam o guard.

### AT-69 — Página de detalhe

1. Na lista, clique em uma obra.
2. A interface consulta `GET /obras/{id}`.
3. A página apresenta dados da obra, status, protocolo, hash, técnica, titular e datas.
4. A seção **Arquivos vinculados** apresenta nome, categoria, MIME type, tamanho e hash de cada arquivo relacionado.
5. A seção **Histórico de auditoria** apresenta ação, data, usuário e detalhes dos eventos relacionados.
6. Se não houver arquivos/eventos, a interface apresenta uma mensagem informativa.

### Endpoints consultados pela interface

| Método | Endpoint | Uso |
|---|---|---|
| GET | `/obras` | Carregar a lista de obras |
| GET | `/obras/:id` | Carregar detalhes, arquivos e auditoria |

O frontend também envia `X-User-Id` nas duas chamadas. As rotas GET atuais não aplicam o `PermissaoGuard`; portanto, o cabeçalho nelas é enviado como contexto do ator selecionado, mas não significa que a consulta esteja autenticada/autorizada por usuário.

## 6. Testes e verificações antes do push

Backend:

```bash
cd backend
npm run build
npm test -- --runInBand
```

Frontend:

```bash
cd frontend
npm run build
npm run lint
```

Se algum comando falhar, leia a primeira mensagem de erro e corrija antes de enviar. Não declare os testes como aprovados se não tiverem sido executados com sucesso.

## 7. Git: enviar as alterações

Confira o estado:

```bash
git status
```

Crie uma branch conforme a convenção do grupo/Jira. Exemplo (substitua pela chave real do ticket):

```bash
git switch -c feature/AT-65-69-76-77-interface-documentacao
```

Revise as alterações:

```bash
git diff --check
git diff
```

Adicione os arquivos e faça o commit:

```bash
git add README.md backend/.env.example backend/src/main.ts frontend/.env.example frontend/src/App.jsx frontend/src/App.css frontend/src/index.css docs/diagramas

git commit -m "feat: implementa seletor de ator e detalhe de obra"
```

Antes de enviar, confirme que nenhum `.env` ou segredo foi adicionado:

```bash
git status
```

Envie a branch:

```bash
git push -u origin feature/AT-65-69-76-77-interface-documentacao
```

Depois, abra um Pull Request no GitHub da branch para a branch de integração definida pelo grupo (por exemplo, `dev`). Não faça push direto em `main` se o fluxo do grupo exigir revisão por PR.

## 8. Documentação e diagramas

- Requisitos e regras: diretório `docs/`.
- Diagramas Mermaid atualizados: [`docs/diagramas/uc03.md`](docs/diagramas/uc03.md) (renderizados pelo GitHub) e fontes `.mmd` em `docs/diagramas/`.
- Descrição detalhada do UC-03: `implementacao_caso_de_uso.md`.

Os diagramas devem ser atualizados novamente se os nomes de classes, rotas ou relacionamentos do código forem alterados.

## 9. Segurança e observações para a apresentação

- `X-User-Id` é um mecanismo de seleção de ator para testes, não autenticação segura. Qualquer cliente HTTP pode forjar esse cabeçalho.
- `SUPABASE_SECRET_KEY` é exclusiva do backend e não pode ser commitada.
- As permissões de leitura pública e as políticas RLS devem ser revisadas antes de qualquer implantação real.
- A tela mostra metadados de arquivos; não expõe links públicos de armazenamento.
- O registro de eventos depende de os eventos estarem gravados na tabela `evento_auditoria` e relacionados por `obra_id`.
