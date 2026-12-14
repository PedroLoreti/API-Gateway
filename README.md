# API-Gateway

API Gateway em NestJS (ESM, TypeScript estrito, Vitest, oxlint).

## Arquitetura

- [ADR-0001: Arquitetura e contrato HTTP do MVP](docs/adr/0001-arquitetura-do-mvp.md): fronteiras entre Data Plane e Control Plane, transporte HTTP, precedência, rewrite e erros
- [Exemplos de roteamento](docs/exemplos-de-roteamento.md): requisição → destino esperado

## Requisitos

- Node.js 24+
- `npm install`
- `cp .env.example .env` (no PowerShell: `Copy-Item .env.example .env`)

## Rodando

| Comando               | O que faz                                  |
| --------------------- | ------------------------------------------ |
| `npm run start:dev`   | Sobe em modo watch, lendo `.env`           |
| `npm run start:debug` | Igual ao anterior, com o inspector do Node |
| `npm run build`       | Compila para `dist/`                       |
| `npm run start:prod`  | Roda o build de `dist/`                    |

A porta vem de `PORT` (padrão `3000`). `CATALOG_URL` e `ORDERS_URL` são obrigatórias: sem elas o gateway não sobe. O `.env.example` já traz os valores para dev local (`localhost:3001` e `localhost:3002`).

## Qualidade

| Comando                | O que faz                                            |
| ---------------------- | ---------------------------------------------------- |
| `npm run check`        | Roda tudo abaixo em sequência; use antes de abrir PR |
| `npm run typecheck`    | `tsc --noEmit` em `src/`, `test/` e configs          |
| `npm run lint`         | oxlint com regras type-aware; qualquer warning falha |
| `npm run lint:fix`     | Aplica as correções automáticas do oxlint            |
| `npm run format`       | Formata com Prettier                                 |
| `npm run format:check` | Só verifica a formatação                             |
| `npm test`             | Testes unitários (`src/**/*.spec.ts`)                |
| `npm run test:watch`   | Testes unitários em modo watch                       |
| `npm run test:cov`     | Testes unitários com cobertura (`coverage/`)         |
| `npm run test:e2e`     | Testes end-to-end (`test/**/*.e2e-spec.ts`)          |

### TypeScript

`tsconfig.json` usa `strict` e, além dele:

- `noUncheckedIndexedAccess`: acesso por índice (`arr[0]`, `record[key]`) retorna `T | undefined`
- `noImplicitOverride`: métodos sobrescritos precisam de `override`
- `noImplicitReturns`, `noFallthroughCasesInSwitch`
- `noUnusedLocals`, `noUnusedParameters`: prefixe com `_` parâmetros que precisam existir mas não são usados

`exactOptionalPropertyTypes` fica desligado porque conflita com os tipos do próprio Nest.

### Lint

`.oxlintrc.json` liga as categorias `correctness` e `suspicious` como erro, e `perf` como warning, com os plugins `typescript`, `unicorn`, `oxc`, `import` e `vitest`. As regras type-aware (`no-floating-promises`, `no-misused-promises`, `await-thenable`) dependem do `oxlint-tsgolint`.

### Testes

Os testes unitários ficam ao lado do código como `*.spec.ts`; os e2e ficam em `test/`. Mocks usam `vi.fn()`.

## Demo com Docker Compose

Gateway (`:3000`), `catalog` (`:3001`) e `orders` (`:3002`) rodam na mesma rede do Compose (`demo-net`). Só o gateway é exposto ao host; os serviços são alcançados pelo nome (`http://catalog:3001`, `http://orders:3002`), que o DNS interno do Docker resolve.

O `.env` é opcional aqui: as URLs e portas vêm do `docker-compose.yml`. Se ele existir (por exemplo, com as chaves do Observe), é injetado no gateway.

### Subir

```bash
docker compose up --build -d
docker compose ps
```

A imagem é uma cópia do código no momento do build. **Mudou código, rode de novo com `--build`**, senão o container continua com a versão antiga.

### Serviços de exemplo

| Serviço   | Endpoint         | Demonstra             |
| --------- | ---------------- | --------------------- |
| `catalog` | `GET /products`  | GET com query (`?category=`) |
| `orders`  | `POST /orders`   | POST com corpo JSON   |

Toda resposta traz `service` com o nome de quem respondeu, inclusive as de erro.

Os dois serviços aceitam, em qualquer rota, dois parâmetros para simular problemas:

| Query           | Efeito                                                                 |
| --------------- | ---------------------------------------------------------------------- |
| `?delay=<ms>`   | Espera antes de responder (máximo 10 000 ms)                            |
| `?fail=<status>`| Responde com esse status (inteiro de 400 a 599); outros valores são ignorados |

Combinados (`?delay=2000&fail=503`), o serviço espera e depois falha.

### Testar dentro da rede

Os comandos rodam de dentro do container do gateway, sem passar pelo app Nest: provam que, da posição dele na rede, os serviços respondem pelo nome.

```bash
# GET no catálogo, filtrando por categoria
docker compose exec gateway wget -qO- "http://catalog:3001/products?category=Monitores"

# POST com JSON no orders
docker compose exec gateway node -e "fetch('http://orders:3002/orders', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ item: 'Mouse', quantity: 2 }) }).then(async (r) => console.log(r.status, await r.text()))"

# Falha controlada (o wget esconde o corpo em erros, por isso o fetch)
docker compose exec gateway node -e "fetch('http://catalog:3001/products?fail=503').then(async (r) => console.log(r.status, await r.text()))"

# Resposta lenta
docker compose exec gateway wget -qO- "http://orders:3002/orders?delay=2000" --post-data='{}' --header='content-type: application/json'
```

Do host, só o gateway responde:

```bash
curl http://localhost:3000/health   # 200
curl http://localhost:3001/products # falha: a porta não é publicada
```

O gateway ainda não encaminha requisições; `localhost:3000/catalog/...` e `localhost:3000/orders/...` passam a funcionar com o card de proxy.

### Derrubar

```bash
docker compose down
```
