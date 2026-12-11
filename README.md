# API-Gateway

API Gateway em NestJS (ESM, TypeScript estrito, Vitest, oxlint).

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

A porta vem de `PORT` (padrão `3000`).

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

Gateway (`:3000`), `catalog` (`:3001`) e `orders` (`:3002`) rodam na mesma rede do Compose (`demo-net`). Só o gateway é exposto ao host; os serviços são alcançados pelo nome (`http://catalog:3001`, `http://orders:3002`).

### Subir

```bash
docker compose up --build
```

### Testar

```bash
curl "http://localhost:3000/health"
curl "http://localhost:3000/catalog/products?category=books"
curl -X POST http://localhost:3000/orders -H "Content-Type: application/json" -d '{"item":"x"}'
```

### Derrubar

```bash
docker compose down
```
