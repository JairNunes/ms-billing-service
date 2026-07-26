# language: en
Feature: Billing participa do Saga da Oficina Mecânica
  Como serviço participante, o Billing reage aos comandos do orquestrador,
  gera orçamento, cria pagamento no Mercado Pago (fake), confirma via webhook
  simulado e compensa (refund) quando a saga falha adiante.

  Scenario: Happy path — quote gerado, pagamento criado e aprovado via webhook
    Given uma ordem de serviço "so-100"
    When o orquestrador envia billing.quote.requested com os items:
      | description | quantity | unitCents |
      | Troca de óleo | 2 | 5000 |
      | Filtro de ar   | 1 | 3000 |
    Then o Billing publica billing.quote.generated com amountCents 13000
    When o orquestrador envia billing.payment.requested para o quote gerado
    Then existe um pagamento com status "Pending"
    When o Mercado Pago aprova o pagamento e chega o webhook
    Then o Billing publica billing.payment.approved com amountCents 13000
    And o pagamento fica com status "Approved"

  Scenario: Compensação — refund estorna o pagamento aprovado
    Given uma ordem de serviço "so-200"
    And um pagamento aprovado de 13000 centavos
    When o orquestrador envia billing.payment.refund.requested
    Then o Billing publica billing.payment.refunded
    And o pagamento fica com status "Refunded"

  Scenario: Orçamento inválido gera billing.quote.failed
    Given uma ordem de serviço "so-300"
    When o orquestrador envia billing.quote.requested sem items
    Then o Billing publica billing.quote.failed
