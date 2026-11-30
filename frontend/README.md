# Frontend — UC-03

Interface React + Vite para consultar obras cadastradas no backend NestJS.

## Configuração

```bash
cp .env.example .env
npm ci
npm run dev
```

Configure `VITE_API_URL` em `.env` para apontar à API, por padrão `http://localhost:3000`.

## Funcionalidades desta versão

- Lista e filtro local por título, artista e protocolo.
- Seletor de ator com os seis usuários do `database/seed.sql`.
- Persistência do ator escolhido no `localStorage`.
- Envio de `X-User-Id` em cada requisição HTTP à API.
- Consulta detalhada de obra, arquivos e eventos de auditoria.

O seletor de ator é apenas um recurso de teste, não substitui autenticação. A interface chama `GET /obras` e `GET /obras/:id`.

## Verificação

```bash
npm run build
npm run lint
```
