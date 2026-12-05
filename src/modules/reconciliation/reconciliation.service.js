const db = require('../../database/db');
const { normalizePaymentStatus } = require('../payments/payments.service');

const EVENT_TO_STATUS = {
  'payment.approved': 'PAID',
  'payment.paid': 'PAID',
  'payment.failed': 'FAILED',
  'payment.declined': 'FAILED',
  'payment.canceled': 'CANCELED',
  'payment.refunded': 'REFUNDED'
};

async function processWebhookEvent(payload) {
  const { rows: existingRows } = await db.query(
    'SELECT event_id FROM webhook_events WHERE event_id = $1',
    [payload.event_id]
  );

  if (existingRows.length > 0) {
    return {
      received: true,
      idempotent_replay: true,
      event_id: payload.event_id,
      message: 'Evento já processado anteriormente. Nenhuma alteração duplicada aplicada.'
    };
  }

  const { rows: paymentRows } = payload.payment_id
    ? await db.query('SELECT * FROM payments WHERE id = $1', [payload.payment_id])
    : await db.query('SELECT * FROM payments WHERE external_id = $1', [payload.external_payment_id]);

  const payment = paymentRows[0];
  if (!payment) {
    const err = new Error('Cobrança alvo do webhook não encontrada.');
    err.statusCode = 404;
    err.code = 'PAYMENT_NOT_FOUND';
    throw err;
  }

  const nextStatus = EVENT_TO_STATUS[payload.event_type] || normalizePaymentStatus(payload.status);
  const now = new Date().toISOString();
  const client = await db.getClient();

  try {
    await client.query('BEGIN');

    await client.query(
      `INSERT INTO webhook_events (event_id, event_type, payment_id, external_payment_id, payload, processed_at)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6)`,
      [
        payload.event_id,
        payload.event_type,
        payment.id,
        payment.external_id,
        JSON.stringify(payload),
        now
      ]
    );

    await client.query(
      'UPDATE payments SET status = $1, updated_at = $2 WHERE id = $3',
      [nextStatus, now, payment.id]
    );

    if (nextStatus === 'PAID' || nextStatus === 'CANCELED' || nextStatus === 'REFUNDED') {
      await client.query('UPDATE orders SET status = $1 WHERE id = $2', [nextStatus, payment.order_id]);
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  return {
    received: true,
    idempotent_replay: false,
    event_id: payload.event_id,
    payment_id: payment.id,
    order_id: payment.order_id,
    new_status: nextStatus,
    processed_at: now
  };
}

async function listWebhookEvents() {
  const { rows } = await db.query(
    'SELECT event_id, event_type, payment_id, external_payment_id, processed_at FROM webhook_events ORDER BY processed_at DESC'
  );
  return rows;
}

module.exports = { processWebhookEvent, listWebhookEvents };