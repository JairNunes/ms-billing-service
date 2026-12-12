# ms-billing-service

Saga participant for an auto repair shop: it prices a service order, collects the payment through Mercado Pago, reports each result as an event over SNS/SQS, and undoes its work when the orchestrator asks.

[![CI](https://github.com/JairNunes/ms-billing-service/actions/workflows/ci.yml/badge.svg)](https://github.com/JairNunes/ms-billing-service/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-green?style=flat-square)](LICENSE)
![NestJS](https://img.shields.io/badge/NestJS-10-E0234E?style=flat-square&logo=nestjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![AWS SNS and SQS](https://img.shields.io/badge/AWS-SNS%20%2B%20SQS-FF9900?style=flat-square)

## What this project shows

- **The payment provider sits behind a port with two drivers.** [`mercado-pago.gateway.interface.ts`](src/application/ports/mercado-pago.gateway.interface.ts) is the port. [`mercadopago.module.ts`](src/infrastructure/mercadopago/mercadopago.module.ts) returns the [fake](src/infrastructure/mercadopago/fake-mercado-pago.gateway.ts) or the [real](src/infrastructure/mercadopago/real-mercado-pago.gateway.ts) gateway from `MP_DRIVER`.
- **Payment confirmation is asynchronous and does not trust the webhook body.** A payment is stored as `Pending`. [`webhooks.controller.ts`](src/modules/webhooks/webhooks.controller.ts) reads only the payment id from the notification. [`confirm-payment.use-case.ts`](src/application/use-cases/confirm-payment.use-case.ts) asks the gateway for the status before it publishes `billing.payment.approved` or `billing.payment.failed`.
- **Consumers are idempotent.** [`billing-command.handler.ts`](src/application/handlers/billing-command.handler.ts) skips any `messageId` already in the `ProcessedMessage` table ([`schema.prisma`](prisma/schema.prisma)). [`billing-command.handler.spec.ts`](src/application/handlers/billing-command.handler.spec.ts) covers a duplicate delivery.
- **Compensations are safe to repeat.** [`refund-payment.use-case.ts`](src/application/use-cases/refund-payment.use-case.ts) only re-emits `billing.payment.refunded` for a payment that is already refunded. [`cancel-quote.use-case.ts`](src/application/use-cases/cancel-quote.use-case.ts) leaves a cancelled quote unchanged.
- **Money is integer cents and the rules live in plain classes.** [`quote.entity.ts`](src/domain/quote/quote.entity.ts) derives the amount from the items and rejects empty lists and non-positive values. [`payment.entity.ts`](src/domain/payment/payment.entity.ts) guards the status transitions.

## Architecture

The saga from this service's point of view, with the names from [`contracts.ts`](src/shared/messaging/contracts.ts). Solid arrows are commands and HTTP calls. Dashed arrows are events.

```mermaid
sequenceDiagram
    participant OS as ms-os-service
    participant Billing as ms-billing-service
    participant MP as Mercado Pago
    OS->>Billing: billing.quote.requested
    Billing-->>OS: billing.quote.generated or billing.quote.failed
    OS->>Billing: billing.payment.requested
    Billing->>MP: create checkout preference
    MP->>Billing: POST /webhooks/mercadopago
    Billing->>MP: get payment status
    Billing-->>OS: billing.payment.approved or billing.payment.failed
    opt compensation
        OS->>Billing: billing.payment.refund.requested
        Billing->>MP: refund payment
        Billing-->>OS: billing.payment.refunded
        OS->>Billing: billing.quote.cancelled.requested
    end
```

Payment states, from [`payment.entity.ts`](src/domain/payment/payment.entity.ts):

```mermaid
stateDiagram-v2
    [*] --> Pending: billing.payment.requested
    Pending --> Approved: gateway reports approved
    Pending --> Failed: gateway reports rejected
    Approved --> Refunded: billing.payment.refund.requested
    Pending --> Refunded: billing.payment.refund.requested
    Failed --> [*]
    Refunded --> [*]
```

- A quote starts as `Pending`, and `billing.quote.cancelled.requested` moves it to `Cancelled`. The entity also defines `Approved`, but no use case sets it yet.
- If the gateway call fails while the payment is created, the service publishes `billing.payment.failed` right away ([`create-payment.use-case.ts`](src/application/use-cases/create-payment.use-case.ts)).
- With the fake driver, `POST /payments/:id/simulate-approval` and `/simulate-failure` stand in for the webhook.
- With `MESSAGING_DRIVER=awssqs` the service long-polls one SQS queue for commands and publishes events to one SNS topic. It deletes a message only after the handler returns without error.

## Tech stack

- Node.js 20, TypeScript 5, NestJS 10, PostgreSQL 16 with Prisma 5
- Mercado Pago official SDK (`mercadopago` v2) behind a port, with a fake driver
- AWS SNS and SQS through AWS SDK v3, LocalStack 3 in `docker-compose.yml`
- REST with class-validator, Swagger UI at `/docs`, health check with `@nestjs/terminus` at `/health`, JSON logs with Winston
- Jest 29 and Cucumber 10 for tests; Docker multi-stage image, Kubernetes manifests, GitHub Actions, SonarQube project file

## Run it locally

```bash
# Option A: everything in containers
docker compose up --build

# Option B: database in a container, app with hot reload
cp .env.example .env
docker compose up -d postgres
npm install
npm run prisma:generate
npm run prisma:migrate
npm run start:dev
```

Either way the API listens on `http://localhost:3001` (Swagger at `/docs`, health at `/health`), with PostgreSQL on host port 5433, `MESSAGING_DRIVER=inmemory` and `MP_DRIVER=fake`. Option A also starts LocalStack on port 4566 and applies the Prisma migrations inside the container. A Postman collection for the routes is in [`postman/`](postman), and the configuration is listed in [`.env.example`](.env.example). The real driver needs `MP_DRIVER=real`, `MP_ACCESS_TOKEN` and `MP_NOTIFICATION_URL`.

**Running the whole saga.** Quotes and payments are created only by saga commands, and in `inmemory` mode nothing delivers a command to a running instance: that bus is a test double. No compose file starts the three services together, and each repository's compose brings its own LocalStack on port 4566. To run the flow end to end, set `MESSAGING_DRIVER=awssqs` in all three, point them at one LocalStack or AWS account, and create the wiring by hand: topic `saga-commands` delivers to queues `billing-commands` and `execution-commands`; topics `billing-events` and `execution-events` deliver to queue `os-events`. The names are the defaults in each `.env.example`.

## Tests

```bash
npm run lint        # ESLint with --fix
npm test            # unit tests (Jest)
npm run test:cov    # unit tests with coverage, fails under 80%
npm run test:bdd    # Cucumber scenarios
```

- **Unit:** entities, use cases, the command handler, both payment drivers (the Mercado Pago SDK is mocked), both messaging adapters (the AWS clients are stubbed) and the config loader.
- **BDD:** three scenarios in [`billing-saga.feature`](test/bdd/features/billing-saga.feature): quote, payment and approval through the simulated webhook; refund as compensation; an invalid quote. The step text is in Portuguese.
- Both suites use in-memory repositories ([`in-memory-repositories.ts`](src/application/testing/in-memory-repositories.ts)), the fake gateway and the in-memory bus. The 80% threshold is set in [`package.json`](package.json). The Prisma repositories have no automated tests, and nothing runs against the Mercado Pago sandbox.

## Project structure

```
src/
  domain/                  # Quote and Payment entities with their status enums
  application/             # ports, use cases, command handler, in-memory test repositories
  infrastructure/          # Prisma repositories, messaging adapters, Mercado Pago drivers, config
  modules/                 # NestJS controllers: quotes, payments, webhooks, health
  shared/                  # message contracts, envelope factory, logging, errors
prisma/                    # schema and migration
test/bdd/                  # Gherkin feature, step definitions and Cucumber world
k8s/                       # namespace, configmap, secret, deployment, service, HPA
postman/                   # Postman collection
```

## Design decisions and trade-offs

- **Orchestration over choreography.** This service does not know the order lifecycle. It handles four commands and reports each result as an event, so the saga rules stay in the orchestrator. Cost: it trusts the orchestrator. It creates a payment for any quote id it receives, without checking the quote status.
- **Idempotent consumers.** SQS delivers at least once, so the handler dedupes by `messageId`. Cost: the lookup, the use case and the dedupe record are separate writes, not one transaction.
- **Compensations as explicit commands.** Refund and cancel-quote are ordinary commands that can run more than once. Cost: a refund is confirmed with `billing.payment.refunded`, but cancelling a quote publishes no event.
- **Fake versus real payment driver.** The fake needs no network and no token, so the default run and every test are self-contained. Cost: its state lives in memory and is lost on restart, and the real driver is tested only with the SDK mocked.
- **In-memory versus SNS/SQS adapter.** One port ([`message-publisher.port.ts`](src/shared/messaging/message-publisher.port.ts)) has both, selected in [`messaging.module.ts`](src/infrastructure/messaging/messaging.module.ts). Cost: the in-memory bus only records events and dispatches on demand. It is a test double, not a local broker.
- **Database per service.** Billing has its own PostgreSQL database, and `serviceOrderId` is a plain string with no foreign key outside the service ([`schema.prisma`](prisma/schema.prisma)). Cost: there are no cross-service queries.

**Limits.** The message contracts are one file copied into each of the three repositories, not a shared package. There is no outbox: the row is saved and the event is published in two steps. The webhook does not verify the Mercado Pago signature, the simulate routes are not restricted to the fake driver, and the REST API has no authentication. The repository defines no topic, queue, dead-letter queue or retry policy. There is no deployment pipeline.

## CI/CD

[`ci.yml`](.github/workflows/ci.yml) runs on push and pull request: install, lint, unit tests with coverage, BDD with Cucumber, build, Docker image build. The SonarQube scan step runs only when the `SONAR_TOKEN` and `SONAR_HOST_URL` repository secrets are configured ([`sonar-project.properties`](sonar-project.properties)). There is no deploy step. The manifests in [`k8s/`](k8s) are examples to apply by hand. [`k8s/secret.yaml`](k8s/secret.yaml) holds placeholders, not real credentials, and the image name in the deployment is a placeholder.

## Related repositories

- [ms-os-service](https://github.com/JairNunes/ms-os-service): orchestrator. Service order state machine, commands and compensations, PostgreSQL.
- [ms-execution-service](https://github.com/JairNunes/ms-execution-service): participant. Repair job with its own state machine, MongoDB.
- The three services share no code. Each keeps its own copy of [`src/shared/messaging/contracts.ts`](src/shared/messaging/contracts.ts).

## Context

Started as a capstone project for a postgraduate program in software architecture (FIAP, 2026). I keep it public as a sample of how I design and build.

## License

MIT. See [LICENSE](LICENSE).
