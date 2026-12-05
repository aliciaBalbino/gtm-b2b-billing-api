const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../src/app');
const db = require('../src/database/db');

let server;
let baseUrl;

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await db.pool.end();
});

describe('GTM B2B Billing & Reconciliation API', () => {
  let createdOrderId;
  let createdPaymentId;

  it('GET /health deve retornar status ok', async () => {
    const res = await fetch(`${baseUrl}/health`);
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.status, 'ok');
  });

  it('GET /catalog deve listar os SKUs ativos com pedido mínimo', async () => {
    const res = await fetch(`${baseUrl}/catalog`);
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.ok(Array.isArray(body.items));
    assert.ok(body.items.length >= 1);
  });

  it('POST /orders/simulate deve rejeitar quantidade abaixo do pedido mínimo (422)', async () => {
    const res = await fetch(`${baseUrl}/orders/simulate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: [{ sku: 'GTM-PAPEL-A4-CX', quantity: 1 }]
      })
    });
    const body = await res.json();
    assert.equal(res.status, 422);
    assert.equal(body.error, 'MIN_ORDER_QTY_NOT_MET');
  });

  it('POST /orders deve criar pedido válido e calcular total em centavos (201)', async () => {
    const res = await fetch(`${baseUrl}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer_name: 'GTM Teste Automatizado Ltda',
        customer_document: '12345678000199',
        customer_email: 'qa@gtmholdings.com.br',
        items: [{ sku: 'GTM-PAPEL-A4-CX', quantity: 5 }]
      })
    });
    const body = await res.json();
    assert.equal(res.status, 201);
    assert.equal(body.total_cents, 94950);
    assert.equal(body.status, 'AWAITING_PAYMENT');
    createdOrderId = body.id;
  });

  it('POST /payments deve criar cobrança PIX vinculada ao pedido (201)', async () => {
    const res = await fetch(`${baseUrl}/payments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        order_id: createdOrderId,
        method: 'PIX'
      })
    });
    const body = await res.json();
    assert.equal(res.status, 201);
    assert.equal(body.order_id, createdOrderId);
    assert.equal(body.status, 'PENDING');
    assert.ok(body.pix_code);
    createdPaymentId = body.id;
  });

  it('POST /webhooks/juntosefaz deve conciliar pagamento (202) e garantir idempotência no replay (200)', async () => {
    const eventId = `evt_test_${Date.now()}`;
    const payload = {
      event_id: eventId,
      event_type: 'payment.approved',
      payment_id: createdPaymentId
    };

    const firstRes = await fetch(`${baseUrl}/webhooks/juntosefaz`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const firstBody = await firstRes.json();
    assert.equal(firstRes.status, 202);
    assert.equal(firstBody.idempotent_replay, false);
    assert.equal(firstBody.new_status, 'PAID');

    const replayRes = await fetch(`${baseUrl}/webhooks/juntosefaz`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const replayBody = await replayRes.json();
    assert.equal(replayRes.status, 200);
    assert.equal(replayBody.idempotent_replay, true);
  });
});