# Exemplos de roteamento (v0.1)

Os exemplos abaixo aplicam as regras do [ADR-0001](adr/0001-arquitetura-do-mvp.md). Os endereços são os do Docker Compose. Em dev local, troque por `localhost:3001` e `localhost:3002`.

## Tabela de rotas do v0.1

| `name` | `prefix` | `target` | `methods` | `stripPrefix` |
| --- | --- | --- | --- | --- |
| `catalog` | `/catalog` | `CATALOG_URL` (`http://catalog:3001`) | todos | `true` |
| `orders` | `/orders` | `ORDERS_URL` (`http://orders:3002`) | `POST` | `false` |

As duas rotas mostram os dois modos de rewrite. No `catalog` o prefixo é público e sai antes do encaminhamento. No `orders` o caminho já é o mesmo do upstream.

## Requisição → destino

| # | Requisição ao gateway | Destino | Resposta |
| --- | --- | --- | --- |
| 1 | `GET /catalog/products?category=Monitores` | `GET http://catalog:3001/products?category=Monitores` | `200` do catalog |
| 2 | `GET /catalog/` | `GET http://catalog:3001/` | `404` **do catalog**, repassado |
| 3 | `POST /orders` com JSON | `POST http://orders:3002/orders` com o corpo em stream | `201` do orders |
| 4 | `GET /orders` | não encaminha | `405`, `Allow: POST` (gateway) |
| 5 | `GET /catalogs` | não encaminha: o prefixo casa por segmento inteiro | `404` (gateway) |
| 6 | `GET /health` | não encaminha: caminho reservado | `200 {"status":"ok"}` (gateway) |
| 7 | `GET /catalog/products?fail=503` | `GET http://catalog:3001/products?fail=503` | `503` **do catalog**, corpo sem alteração |
| 8 | `GET /catalog/products?delay=6000` | `GET http://catalog:3001/products?delay=6000` | `504` (gateway) depois de 5 s |
| 9 | `GET /catalog/products` com o catalog parado | tenta `http://catalog:3001/products` | `502` (gateway) |

Os exemplos 2 e 5 mostram a diferença entre os dois `404`. O do exemplo 2 vem do upstream, no formato de erro do Nest. O do exemplo 5 vem do gateway, em `application/problem+json`. O mesmo vale para os exemplos 7 e 8: um `503` do upstream passa sem alteração, e só o gateway gera `502` e `504`.

## Precedência (exemplo hipotético)

Considere uma terceira rota, que **não** está na tabela do v0.1:

| `name` | `prefix` | `target` | `stripPrefix` |
| --- | --- | --- | --- |
| `catalog` | `/catalog` | `http://catalog:3001` | `true` |
| `catalog-admin` | `/catalog/admin` | `http://admin:4000/v1` | `true` |

| Requisição | Rota vencedora | Destino |
| --- | --- | --- |
| `GET /catalog/admin/users` | `catalog-admin`, o maior prefixo | `http://admin:4000/v1/users` (o caminho base `/v1` é mantido) |
| `GET /catalog/administrator` | `catalog`: `/catalog/admin` não casa por segmento | `http://catalog:3001/administrator` |
| `GET /catalog/admin` | `catalog-admin` | `http://admin:4000/v1` |

Algumas configurações são **rejeitadas no boot**:

- duas rotas com `prefix: "/catalog"` e métodos sobrepostos;
- uma rota com `prefix: "/health"`.

## Testar quando o proxy existir

```bash
curl -i "http://localhost:3000/catalog/products?category=Monitores"   # 1
curl -i -X POST http://localhost:3000/orders \
  -H 'content-type: application/json' -d '{"item":"Mouse","quantity":2}' # 3
curl -i http://localhost:3000/orders                                   # 4
curl -i "http://localhost:3000/catalog/products?delay=6000"            # 8
docker compose stop catalog && curl -i http://localhost:3000/catalog/products # 9
```
