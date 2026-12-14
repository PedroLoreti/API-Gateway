# ADR-0001: Arquitetura e contrato HTTP do MVP (v0.1)

- **Status:** aceito
- **Data:** 2026-12-14
- **Card:** NG-04 (E01 Fundação)

## Contexto

O v0.1 precisa encaminhar HTTP para dois serviços de exemplo (`catalog` e `orders`) sem banco, painel ou Kubernetes. Antes de escrever o proxy, este ADR fixa:

- onde ficam as fronteiras entre Data Plane e Control Plane;
- como o gateway fala HTTP com os upstreams;
- qual rota vence quando mais de uma casa (precedência);
- como o caminho é reescrito (rewrite);
- o que o gateway responde quando algo falha.

Termos como upstream, rewrite e snapshot seguem o glossário do projeto.

## Decisão

### 1. Jornada de uma requisição

```mermaid
sequenceDiagram
  participant C as Cliente
  participant N as Nest (Express)
  participant R as RouteResolver
  participant P as Proxy (undici)
  participant U as Upstream

  C->>N: GET /catalog/products?category=Monitores
  N->>N: helmet · /health? → HealthController
  N->>R: GatewayMiddleware(req)
  R->>R: normaliza caminho · maior prefixo · método
  R-->>P: rota "catalog" + URL de destino
  P->>U: GET http://catalog:3001/products?category=Monitores (stream)
  U-->>P: 200 + corpo (stream)
  P-->>C: 200 + corpo (stream)
```

1. **Nest (Express)** recebe a conexão e aplica o `helmet`. Os caminhos reservados do próprio gateway (`/health`) vão para os controllers do Nest e nunca são encaminhados.
2. **`GatewayMiddleware`** é um `NestMiddleware` registrado para todos os caminhos exceto os reservados. Ele recebe `req` e `res` crus do Express.
3. **`RouteResolver`** é uma função pura: recebe método e caminho e devolve a rota escolhida e o caminho reescrito, ou o motivo de não ter rota (404 ou 405). Não faz I/O.
4. **Proxy** abre a chamada ao upstream, encaminha o corpo da requisição em stream e devolve status, cabeçalhos e corpo da resposta também em stream.
5. **Upstream** responde. O gateway não altera o corpo da resposta.

### 2. Fronteiras entre Data Plane e Control Plane

```mermaid
flowchart LR
  subgraph CP["Control Plane (v0.1: código + env)"]
    ENV[".env / docker-compose"] --> VAL["Validação no boot (Zod)"]
    RT["src/gateway/routes.ts"] --> VAL
  end
  VAL -- "tabela de rotas imutável" --> MW
  subgraph DP["Data Plane (processo Nest)"]
    MW[GatewayMiddleware] --> RES[RouteResolver] --> PX[Proxy]
  end
  Cliente --> MW
  PX --> catalog
  PX --> orders
```

| | Data Plane | Control Plane |
| --- | --- | --- |
| **Responsabilidade** | Processar tráfego: casar rota, reescrever, encaminhar, mapear erros | Definir, validar e publicar rotas, destinos e políticas |
| **No v0.1** | `src/gateway/` dentro do processo Nest | Não é um serviço: é o `routes.ts` + variáveis de ambiente, validados com Zod quando o processo sobe |
| **A partir do v0.2 (E03)** | Igual, mas troca a tabela em memória ao receber um snapshot novo | Serviço próprio com PostgreSQL, que publica snapshots versionados |

Regras da fronteira, válidas desde já:

- **O Data Plane só lê uma tabela de rotas imutável.** Ele não sabe se ela veio de um arquivo, do env ou de um snapshot. A tabela é o contrato entre os dois planos.
- **Nenhuma I/O de configuração no caminho da requisição.** Nada de banco nem de leitura de arquivo por requisição.
- **Configuração inválida não sobe.** No v0.1 o processo falha no boot. No v0.2 um snapshot inválido é rejeitado e o Data Plane continua com o último snapshot válido.

### 3. Transporte HTTP

**Escolha:** `undici.request` dentro de um `NestMiddleware`, com o body parser do Nest desligado (`bodyParser: false`).

| Alternativa | Por que não |
| --- | --- |
| `http-proxy-middleware` / `http-proxy` | Esconde justamente o que o projeto quer controlar (timeouts, mapeamento de erros, cabeçalhos), e o `http-proxy` está praticamente sem manutenção |
| `fetch` nativo | Descomprime gzip/br sozinho mas mantém `content-encoding`, recusa alguns cabeçalhos (`host`, `connection`) e tem um timeout só, via `AbortSignal` |
| `node:http` puro | Funciona, mas exige reimplementar pool de conexões, timeouts e abort à mão |
| Controller `@All('*')` | Passa por pipes, interceptors e serialização do Nest, que empurram para bufferizar o corpo. O middleware recebe o stream cru |

Por que `undici`: é o cliente HTTP que o próprio Node usa por baixo do `fetch`, mantido pelo time do Node. Ele tem:

- pool de conexões keep-alive por origem, que vai ser útil no balanceamento (E05);
- timeouts separados de conexão, de cabeçalhos e de corpo, úteis na resiliência (E06);
- corpo em stream nos dois sentidos;
- nenhuma descompressão automática.

Regras de transporte:

- **Streaming nos dois sentidos.** O corpo da requisição e o da resposta passam em stream, sem carregar o corpo inteiro na memória. Por isso `bodyParser: false`: o parser do Nest consumiria o stream antes do middleware.
- **Timeout único no v0.1:** `UPSTREAM_TIMEOUT_MS`, padrão `5000`, aplicado como tempo máximo de conexão e de espera pelos cabeçalhos da resposta. Timeout por rota fica para o E06.
- **Cliente desconectou → aborta a chamada ao upstream.**
- **Sem retry no v0.1.** Retry depende de saber se a operação é idempotente, o que fica para o E06.
- **Cabeçalhos:**
  - remover os hop-by-hop nos dois sentidos (`connection`, `keep-alive`, `proxy-connection`, `proxy-authenticate`, `proxy-authorization`, `te`, `trailer`, `transfer-encoding`, `upgrade` e os listados em `Connection`);
  - `Host` vira o host do upstream;
  - o gateway é a borda, então **sobrescreve** `X-Forwarded-For`, `X-Forwarded-Proto` e `X-Forwarded-Host` e não confia nos valores enviados pelo cliente;
  - os cabeçalhos do `helmet` valem para todas as respostas, mas se o upstream mandar o mesmo cabeçalho, vale o do upstream.

### 4. Formato de uma rota

```ts
interface Route {
  name: string;          // identifica o upstream em erros e logs: "catalog"
  prefix: string;        // "/catalog": começa com "/", sem "/" no final
  target: string;        // "http://catalog:3001": URL http(s), pode ter caminho base, sem query nem hash
  methods?: string[];    // ["POST"]; ausente = todos os métodos
  stripPrefix?: boolean; // padrão false
}
```

Para o v0.1, a tabela é montada em `src/gateway/routes.ts` a partir de `CATALOG_URL` e `ORDERS_URL`, que já são validadas pelo `envSchema`.

### 5. Precedência

1. **Caminhos reservados do gateway** (`/health`) vêm antes de tudo e nunca são encaminhados. Uma rota cujo prefixo colida com eles é rejeitada no boot.
2. **O caminho é normalizado uma única vez** com `new URL()`, que resolve `.` e `..` e não decodifica `%xx`. O match e o rewrite usam essa mesma string, para que o caminho que casou seja exatamente o caminho encaminhado.
3. **O prefixo casa por segmento inteiro.** `/catalog` casa `/catalog`, `/catalog/` e `/catalog/...`, mas não `/catalogs`. O match diferencia maiúsculas de minúsculas.
4. **O maior prefixo vence.** Entre `/catalog` e `/catalog/admin`, a requisição `/catalog/admin/x` vai para `/catalog/admin`.
5. **O método filtra dentro do prefixo vencedor.**
   - Se nenhuma rota casa o caminho, a resposta é `404`.
   - Se o caminho casa mas o método não é aceito, a resposta é `405` com o cabeçalho `Allow`.
   - O resolver não cai para um prefixo menor por causa do método, porque isso esconderia erros de configuração.
6. **Ambiguidade é erro de configuração.** Duas rotas com o mesmo prefixo e métodos sobrepostos são rejeitadas no boot. A ordem de declaração nunca decide nada.

### 6. Rewrite

- `stripPrefix: false`: o caminho segue igual.
- `stripPrefix: true`: o prefixo é removido, e um resto vazio vira `/`.
- O resultado é anexado ao caminho base do `target`. Com `target` igual a `http://svc/v1`, o caminho `/products` vira `/v1/products`.
- A query string é repassada sem alteração.

Cuidado com `new URL(path, target)`: um `path` que começa com `/` **descarta** o caminho base do `target`. Por isso a junção é feita na mão.

### 7. Semântica de erros

Os erros **gerados pelo gateway** usam Problem Details ([RFC 9457](https://www.rfc-editor.org/rfc/rfc9457)) com `Content-Type: application/problem+json`. Por exemplo:

```json
{
  "type": "about:blank",
  "title": "Gateway Timeout",
  "status": 504,
  "detail": "O upstream 'catalog' não respondeu em 5000 ms.",
  "instance": "/catalog/products"
}
```

O `detail` cita o `name` da rota, nunca a URL ou o host interno do upstream.

| Situação | Status | Quem responde |
| --- | --- | --- |
| Nenhuma rota casa o caminho | `404` | gateway |
| O caminho casa, mas o método não é aceito | `405` + `Allow` | gateway |
| O upstream recusa a conexão, o DNS falha ou o socket cai antes dos cabeçalhos (`ECONNREFUSED`, `ENOTFOUND`, `ECONNRESET`, `UND_ERR_SOCKET`) | `502` | gateway |
| O upstream não conecta ou não manda cabeçalhos dentro de `UPSTREAM_TIMEOUT_MS` (`UND_ERR_CONNECT_TIMEOUT`, `UND_ERR_HEADERS_TIMEOUT`) | `504` | gateway |
| O upstream respondeu com qualquer status, inclusive 4xx e 5xx | o mesmo status | **upstream, repassado sem alteração** |
| A falha acontece depois que os cabeçalhos já foram enviados ao cliente | não há como mudar o status | o gateway **destrói a conexão** para o cliente ver uma resposta truncada, não um sucesso parcial |
| Erro interno do gateway | `500` | gateway |

Os status `502` e `504` significam sempre que o gateway não conseguiu uma resposta. Um `503` vindo do upstream continua `503`, com o corpo do upstream.

### 8. Escopo do v0.1

**Entra:**

- proxy HTTP/1.1 com streaming;
- tabela de rotas estática validada no boot;
- precedência e rewrite como descritos acima;
- o mapeamento de erros acima;
- timeout global;
- `/health`;
- os dois serviços de exemplo no Docker Compose;
- testes unitários do `RouteResolver` e testes e2e do proxy.

**Não entra:**

| Item | Onde entra |
| --- | --- |
| Control Plane, banco, snapshots e hot reload | E03 |
| Autenticação e rate limit | E04 |
| Várias instâncias por upstream, balanceamento e health check ativo | E05 |
| Retry, circuit breaker, cache e timeout por rota | E06 |
| Request ID, métricas e traces próprios | E07 |
| WebSocket e `Upgrade`, HTTP/2 até o upstream, CORS | Fora do escopo do v0.1 |

## Consequências

- **Positivas:**
  - O `RouteResolver` é puro, então dá para testar precedência e rewrite sem subir servidor nem rede.
  - O contrato da tabela de rotas permite trocar a fonte da configuração no v0.2 sem mexer no Data Plane.
  - Status de erro previsíveis facilitam depurar e, no E07, contar falhas por tipo.
- **Negativas:**
  - Como o Nest não parseia corpo, qualquer endpoint próprio do gateway que receba JSON (a API administrativa do v0.2, por exemplo) vai precisar de um parser registrado só para ele.
  - Erros do middleware não passam pelos exception filters do Nest, então o gateway escreve as próprias respostas de erro.
  - Adiciona a dependência `undici`.
- **A revisar:** se o v0.2 fizer o Control Plane rodar no mesmo processo, este ADR deve ganhar um sucessor que defina como o snapshot é entregue (push ou pull) e trocado de forma atômica.

Exemplos concretos estão em [docs/exemplos-de-roteamento.md](../exemplos-de-roteamento.md).
