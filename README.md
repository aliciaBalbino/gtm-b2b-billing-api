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

## Utilização de Inteligência Artificial

- **Ferramentas utilizadas:** **Google NotebookLM** (para estruturação visual e mapeamento de processos antes da inicialização do código) e **Gemini (Google)** (como mentor técnico durante toda a execução).
- **Etapas e papel da IA como mentora:**
  1. **Pré-projeto e Planejamento (NotebookLM & Gemini):** Mapeamento do fluxo processual em 6 etapas (*Setup e Planejamento*, *Core e Persistência*, *Integração de Pagamento*, *Segurança e Swagger*, *Diferenciais Opcionais* e *Documentação e Envio*), definição de estratégia focada em MVP funcional e escolha da stack Node.js para ganho de velocidade sem superengenharia[cite: 2].
  2. **Arquitetura e Modelagem:** Apoio na organização modular em camadas, modelagem relacional no PostgreSQL (Supabase) com integridade transacional e definição dos estados de pedido e pagamento.
  3. **Implementação e Mitigação de Riscos:** Revisão contínua das validações com Zod, tratamento de erros de integração com o gateway Juntos Se Faz, implementação de idempotência na conciliação via webhook e configuração da especificação OpenAPI/Swagger, reduzindo riscos de falha humana e acelerando a programação.
  4. **Testes e Documentação:** Estruturação da suíte automatizada (`node:test`) e revisão da documentação técnica.
- **Revisão e validação:** Todo o código sugerido foi analisado, adaptado às regras de negócio e validado por meio de testes automatizados (`npm test`, 6/6 passando) e testes manuais via Swagger UI com persistência real no Supabase.

### Mapeamento Inicial do Processo (NotebookLM)

![Mapeamento de Processos no NotebookLM](docs/notebooklm-mindmap.jpg)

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
