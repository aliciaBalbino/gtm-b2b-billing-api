const swaggerDocument = {
  openapi: '3.0.0',
  info: {
    title: 'GTM B2B Billing & Reconciliation API',
    version: '1.0.0',
    description:
      'API B2B de pedidos por lote/SKU, cobranças integradas ao gateway Juntos Se Faz (staging) e conciliação idempotente via webhook.'
  },
  paths: {
    '/health': {
      get: {
        summary: 'Healthcheck da API',
        responses: {
          200: { description: 'Serviço ativo' }
        }
      }
    },
    '/catalog': {
      get: {
        summary: 'Lista SKUs / lotes B2B com pedido mínimo e preço em centavos',
        responses: {
          200: { description: 'Lista de itens ativos' }
        }
      }
    },
    '/orders/simulate': {
      post: {
        summary: 'Simula pedido B2B validando pedido mínimo e calculando total em centavos',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              example: {
                items: [{ sku: 'GTM-PAPEL-A4-CX', quantity: 5 }]
              }
            }
          }
        },
        responses: {
          200: { description: 'Simulação calculada' },
          400: { description: 'Erro de validação' },
          404: { description: 'SKU não encontrado' },
          422: { description: 'Quantidade abaixo do pedido mínimo' }
        }
      }
    },
    '/orders': {
      post: {
        summary: 'Cria um pedido B2B persistido no banco',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              example: {
                customer_name: 'GTM Suprimentos Ltda',
                customer_document: '12345678000199',
                customer_email: 'compras@gtmholdings.com.br',
                items: [{ sku: 'GTM-PAPEL-A4-CX', quantity: 5 }]
              }
            }
          }
        },
        responses: {
          201: { description: 'Pedido criado' },
          400: { description: 'Erro de validação' },
          422: { description: 'Quantidade abaixo do pedido mínimo' }
        }
      }
    },
    '/orders/{id}': {
      get: {
        summary: 'Consulta pedido por ID',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } }
        ],
        responses: {
          200: { description: 'Detalhes do pedido' },
          404: { description: 'Pedido não encontrado' }
        }
      }
    },
    '/payments': {
      post: {
        summary: 'Gera cobrança (PIX, BOLETO ou CARD) integrada à Juntos Se Faz',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              example: {
                order_id: 'ord_...',
                method: 'PIX'
              }
            }
          }
        },
        responses: {
          201: { description: 'Cobrança criada' },
          404: { description: 'Pedido não encontrado' },
          409: { description: 'Pedido já pago' }
        }
      },
      get: {
        summary: 'Lista histórico de cobranças com filtros opcionais',
        parameters: [
          { name: 'status', in: 'query', schema: { type: 'string' } },
          { name: 'method', in: 'query', schema: { type: 'string' } },
          { name: 'order_id', in: 'query', schema: { type: 'string' } }
        ],
        responses: {
          200: { description: 'Histórico de cobranças' }
        }
      }
    },
    '/payments/{id}': {
      get: {
        summary: 'Consulta cobrança por ID',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } }
        ],
        responses: {
          200: { description: 'Detalhes da cobrança' },
          404: { description: 'Cobrança não encontrada' }
        }
      }
    },
    '/payments/{id}/refund': {
      post: {
        summary: 'Estorna uma cobrança paga (PAID -> REFUNDED) integrada à Juntos Se Faz',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } }
        ],
        requestBody: {
          required: false,
          content: {
            'application/json': {
              example: {
                reason: 'Devolução parcial/total do lote B2B'
              }
            }
          }
        },
        responses: {
          200: { description: 'Cobrança e pedido estornados com sucesso' },
          404: { description: 'Cobrança não encontrada' },
          409: { description: 'Cobrança não está com status PAID' }
        }
      }
    },
    '/webhooks/juntosefaz': {
      post: {
        summary: 'Recebe evento de pagamento e concilia de forma idempotente via event_id',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              example: {
                event_id: 'evt_001',
                event_type: 'payment.approved',
                payment_id: 'pay_...'
              }
            }
          }
        },
        responses: {
          200: { description: 'Replay idempotente (evento já processado)' },
          202: { description: 'Evento conciliado com sucesso' },
          404: { description: 'Cobrança não encontrada' }
        }
      }
    },
    '/webhooks/events': {
      get: {
        summary: 'Lista eventos de webhook já conciliados',
        responses: {
          200: { description: 'Lista de eventos processados' }
        }
      }
    }
  }
};

module.exports = swaggerDocument;