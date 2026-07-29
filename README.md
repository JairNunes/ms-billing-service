# Billing Service — Oficina Mecânica (FIAP Tech Challenge Fase 4)

Microsserviço de **orçamento (Quote)** + **pagamento (Payment)** via **Mercado Pago**.
É um **participante** do Saga orquestrado (o orquestrador é o **OS Service**). Este serviço é
"burro e idempotente": recebe comandos, executa, publica o resultado. Não conhece a saga inteira.

- Stack: **NestJS 10 + Prisma + PostgreSQL** (banco próprio), Clean Architecture (domain / application / infrastructure / modules).
- Mensageria: **SNS + SQS** (prod / LocalStack) ou **in-memory** (dev/testes).
- Pagamento: **Mercado Pago** (SDK oficial) com adapter **fake** para dev/testes/demo.
- Contrato do saga (comandos, eventos e compensações): `src/shared/messaging/contracts.ts`.

## Papel no Saga

```
OS Service (orquestrador)                    Billing Service (este)
  ── billing.quote.requested ───────────►  gera Quote (soma items)
  ◄── billing.quote.generated ──────────  (ou billing.quote.failed)
  ── billing.payment.requested ─────────►  cria pagamento no Mercado Pago (Pending)
                                            webhook do MP aprova/recusa
  ◄── billing.payment.approved ─────────  (ou billing.payment.failed)
  ── billing.quote.cancelled.requested ─►  COMPENSAÇÃO: marca Quote Cancelled
  ── billing.payment.refund.requested ──►  COMPENSAÇÃO: estorna no MP
  ◄── billing.payment.refunded ─────────
```

Comandos consumidos (`billing.*`) e eventos publicados seguem o envelope padrão
(`messageId`, `sagaId = serviceOrderId`, `correlationId`, `type`, `occurredAt`, `source`, `payload`).
Todo handler é **idempotente** via a tabela `ProcessedMessage` (dedupe por `messageId`).

## Entidades (Postgres via Prisma)

- **Quote**: `id, serviceOrderId, items(JSON), amountCents, status[Pending|Cancelled|Approved]`.
  `amountCents` é derivado da soma `quantity * unitCents` dos items.
- **Payment**: `id, serviceOrderId, quoteId, mpPaymentId, amountCents, status[Pending|Approved|Failed|Refunded]`.
- **ProcessedMessage**: `messageId` (idempotência de comandos e webhook).

## Integração Mercado Pago (fake vs real)

Selecionada por `MP_DRIVER`:

- `MP_DRIVER=fake` (default): `FakeMercadoPagoGateway` — sem rede, sem token. Gera um `mpPaymentId`
  e mantém o status em memória (`pending` → `approved`/`refunded` via simulação). Usado em dev,
  testes e na demo do vídeo.
- `MP_DRIVER=real`: `RealMercadoPagoGateway` usando o SDK `mercadopago`. Cria uma **Preference**
  (Checkout Pro) e devolve `id` + `init_point`. Requer `MP_ACCESS_TOKEN`. A aprovação chega pelo
  **webhook**, que consulta o status real do pagamento no MP.

O pagamento nasce **Pending** e só vira **Approved/Failed** quando o webhook processa o status.

### Webhook

`POST /webhooks/mercadopago` — recebe `{ type, data: { id } }` do MP, consulta o status do
pagamento e, ao aprovar, publica `billing.payment.approved`; ao recusar, `billing.payment.failed`.

Para demo sem depender do MP real:
- `POST /payments/:id/simulate-approval` → mesmo caminho de aprovação.
- `POST /payments/:id/simulate-failure` → mesmo caminho de recusa.

## Endpoints REST (Swagger em `/docs`)

| Método | Rota | Descrição |
|-------|------|-----------|
| GET  | `/health` | liveness/readiness (checa Postgres, @nestjs/terminus) |
| GET  | `/quotes/:serviceOrderId` | orçamentos da OS |
| GET  | `/payments/:serviceOrderId` | pagamentos da OS |
| POST | `/webhooks/mercadopago` | notificação do Mercado Pago |
| POST | `/payments/:id/simulate-approval` | demo: aprova |
| POST | `/payments/:id/simulate-failure` | demo: recusa |

Coleção Postman: [`postman/Billing-Service.postman_collection.json`](postman/Billing-Service.postman_collection.json).

## Como rodar

### Local (dev, sem infra externa)

```bash
npm install
npx prisma generate
# in-memory + fake: sobe sem Postgres real? Não — REST usa Prisma. Para o app completo, use docker-compose.
```

### docker-compose (Postgres + LocalStack + serviço)

```bash
cp .env.example .env
docker compose up --build
# app:        http://localhost:3001
# swagger:    http://localhost:3001/docs
# postgres:   localhost:5433
# localstack: localhost:4566 (SNS/SQS)
```

O container roda `prisma migrate deploy` antes de subir. Por padrão sobe com
`MESSAGING_DRIVER=inmemory` e `MP_DRIVER=fake` (demo autocontida). Para exercitar SNS/SQS de
verdade, crie o topic/queue no LocalStack e troque `MESSAGING_DRIVER=awssqs`.

## Configuração (env)

Ver [`.env.example`](.env.example). Principais:

- `DATABASE_URL` — Postgres do Billing (banco próprio).
- `MESSAGING_DRIVER` = `inmemory` | `awssqs`; `BILLING_EVENTS_TOPIC_ARN`, `BILLING_COMMANDS_QUEUE_URL`, `AWS_*`.
- `MP_DRIVER` = `fake` | `real`; `MP_ACCESS_TOKEN`, `MP_NOTIFICATION_URL`.

## Testes

```bash
npm run lint          # eslint
npm test -- --coverage  # jest (unit) + cobertura (>= 80%)
npm run test:bdd      # cucumber (fluxo do saga + compensação)
```

- **Unit** (Jest + ts-jest): domínio, use-cases (gerar quote, criar pagamento, aprovar via webhook,
  refund), handler de comandos, gateways e adapters de mensageria — tudo com `FakeMercadoPagoGateway`
  e `InMemoryMessaging`.
- **BDD** (`@cucumber/cucumber`): `test/bdd/features/billing-saga.feature`
  cobre quote.requested → quote.generated → payment.requested → aprovação via webhook simulado →
  payment.approved, mais o cenário de **compensação (refund)** e o de orçamento inválido.

## Deploy (Kubernetes)

Manifests em [`k8s/`](k8s/): `namespace`, `configmap`, `secret`, `deployment` (2 réplicas, probes em
`/health`, roda migration no start), `service` (ClusterIP) e `hpa` (CPU/mem, 2→6 réplicas).

## Arquitetura (Clean Architecture)

```
src/
  domain/          Quote, Payment (regras + state machine, sem framework)
  application/     ports (interfaces), use-cases, handlers (idempotência), testing (fakes)
  infrastructure/  prisma, repositories, messaging (inmemory|snssqs), mercadopago (fake|real), config
  modules/         quotes, payments, webhooks, health (HTTP/Nest)
  shared/          messaging (contrato+envelope), logging, errors
```

Regra inviolável do saga: **nenhum serviço lê/escreve o banco de outro** — só mensagem/REST.
