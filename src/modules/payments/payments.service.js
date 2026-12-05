const { v4: uuidv4 } = require('uuid');
const db = require('../../database/db');
const ordersService = require('../orders/orders.service');
const { createGatewayCharge } = require('../../integrations/juntosefaz/juntosefaz.client');

function normalizePaymentStatus(gatewayStatus) {
  const map = {
    pending: 'PENDING',
    approved: 'PAID',
    paid: 'PAID',
    declined: 'FAILED',
    failed: 'FAILED',
    canceled: 'CANCELED',
    refunded: 'REFUNDED'
  };
  return map[String(gatewayStatus || '').toLowerCase()] || 'PENDING';
}

function formatPaymentRow(row) {
  if (!row) return null;
  return {
    ...row,
    amount_cents: Number(row.amount_cents),
    raw_gateway_response:
      typeof row.raw_gateway_response === 'string'
        ? JSON.parse(row.raw_gateway_response)
        : row.raw_gateway_response
  };
}

async function createPayment({ order_id, method }) {
  const order = await ordersService.getOrderById(order_id);
  if (!order) {
    const err = new Error('Pedido não encontrado para gerar cobrança.');
    err.statusCode = 404;
    err.code = 'ORDER_NOT_FOUND';
    throw err;
  }

  if (order.status === 'PAID') {
    const err = new Error('Este pedido já foi pago.');
    err.statusCode = 409;
    err.code = 'ORDER_ALREADY_PAID';
    throw err;
  }

  const gatewayResult = await createGatewayCharge({
    orderId: order.id,
    amountCents: order.total_cents,
    method,
    description: `Cobrança B2B pedido ${order.id}`,
    customerEmail: order.customer_email
  });

  const paymentId = `pay_${uuidv4()}`;
  const now = new Date().toISOString();
  const internalStatus = normalizePaymentStatus(gatewayResult.status);

  await db.query(
    `INSERT INTO payments (
      id, order_id, external_id, method, amount_cents, status,
      pix_code, boleto_line, gateway_environment, raw_gateway_response,
      created_at, updated_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11, $12)`,
    [
      paymentId,
      order.id,
      gatewayResult.external_id,
      method,
      order.total_cents,
      internalStatus,
      gatewayResult.pix_code,
      gatewayResult.boleto_line,
      gatewayResult.environment || 'staging',
      JSON.stringify(gatewayResult),
      now,
      now
    ]
  );

  if (internalStatus === 'PAID') {
    await db.query("UPDATE orders SET status = 'PAID' WHERE id = $1", [order.id]);
  }

  return getPaymentById(paymentId);
}

async function getPaymentById(paymentId) {
  const { rows } = await db.query('SELECT * FROM payments WHERE id = $1', [paymentId]);
  return formatPaymentRow(rows[0]);
}

async function listPayments({ status, method, orderId }) {
  const clauses = [];
  const params = [];

  if (status) {
    params.push(String(status).toUpperCase());
    clauses.push(`status = $${params.length}`);
  }
  if (method) {
    params.push(String(method).toUpperCase());
    clauses.push(`method = $${params.length}`);
  }
  if (orderId) {
    params.push(orderId);
    clauses.push(`order_id = $${params.length}`);
  }

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const { rows } = await db.query(
    `SELECT * FROM payments ${where} ORDER BY created_at DESC`,
    params
  );

  return rows.map(formatPaymentRow);
}

const { transitionGatewayPayment } = require('../../integrations/juntosefaz/juntosefaz.client');

async function refundPayment(paymentId, reason = 'Estorno solicitado pelo cliente') {
  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');

    const payRes = await client.query(
      'SELECT * FROM payments WHERE id = $1 FOR UPDATE',
      [paymentId]
    );

    if (payRes.rowCount === 0) {
      const err = new Error('Cobrança não encontrada.');
      err.statusCode = 404;
      err.code = 'PAYMENT_NOT_FOUND';
      throw err;
    }

    const payment = payRes.rows[0];

    if (payment.status !== 'PAID') {
      const err = new Error(
        `Apenas cobranças pagas (PAID) podem ser estornadas. Status atual: ${payment.status}.`
      );
      err.statusCode = 409;
      err.code = 'INVALID_PAYMENT_STATUS_FOR_REFUND';
      throw err;
    }

    const gatewayResult = await transitionGatewayPayment(
      payment.external_id,
      'refund',
      reason
    );

    const updatedPayRes = await client.query(
      `UPDATE payments
          SET status = 'REFUNDED',
              updated_at = NOW()
        WHERE id = $1
        RETURNING *`,
      [paymentId]
    );

    await client.query(
      `UPDATE orders
          SET status = 'REFUNDED',
              updated_at = NOW()
        WHERE id = $1`,
      [payment.order_id]
    );

    await client.query('COMMIT');

    return {
      ...updatedPayRes.rows[0],
      gateway_refund: gatewayResult
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { createPayment, getPaymentById, listPayments, normalizePaymentStatus };