# GTM B2B Billing & Reconciliation API

API REST back-end para gestão de pedidos B2B por lote/SKU, emissão de cobranças integradas ao gateway **Juntos Se Faz** (ambiente de staging) e conciliação idempotente via webhook.

## Objetivo

Modelar o fluxo financeiro e operacional de compras B2B: consulta de catálogo com lotes mínimos, simulação e criação de pedidos com cálculo monetário inteiro em centavos, emissão de cobranças (`PIX`, `BOLETO` e `CARD`) e estornos integrados ao gateway, além de conciliação transacional e idempotente de eventos.

## Tecnologias e Arquitetura

- **Runtime e Framework:** Node.js (v22) + Express
- **Validação de Dados:** Zod (`validateRequest` middleware)
- **Banco de Dados:** PostgreSQL (Supabase) via `pg` (`node-postgres`) com transações (`BEGIN` / `COMMIT` / `ROLLBACK`)
- **Documentação Interativa:** Swagger UI / OpenAPI 3.0 (`swagger-ui-express`)
- **Testes Automatizados:** Node.js Test Runner (`node:test` + `node:assert/strict`)

### Estrutura de Pastas

```text
src/
├── config/          # Variáveis de ambiente (env.js) e especificação Swagger/OpenAPI (swagger.js)
├── database/        # Pool de conexão PostgreSQL (db.js)
├── integrations/    # Cliente HTTP da API Juntos Se Faz (juntosefaz.client.js)
├── middlewares/     # Validação com Zod e tratamento centralizado de erros
├── modules/
│   ├── catalog/         # Consulta de SKUs, preços em centavos e lotes mínimos
│   ├── orders/          # Simulação, criação e consulta de pedidos B2B
│   ├── payments/        # Emissão, consulta, histórico e estorno de cobranças
│   └── reconciliation/  # Recebimento de webhooks e conciliação idempotente
├── app.js           # Configuração da aplicação Express e rotas
└── server.js        # Inicialização do servidor HTTP
tests/               # Testes automatizados de integração e regras de negócio