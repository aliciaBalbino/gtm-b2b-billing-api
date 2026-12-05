const { v4: uuidv4 } = require('uuid');
const db = require('../../database/db');
const catalogRepo = require('../catalog/catalog.repository');

async function calculateOrderItems(items) {
  let totalCents = 0;
  const resolvedItems = [];

  for (const item of items) {
    const product = await catalogRepo.findBySku(item.sku);
    if (!product || !product.active) {
      const err = new Error(`SKU não encontrado ou inativo: ${item.sku}`);
      err.statusCode = 404;
      err.code = 'SKU_NOT_FOUND';
      throw err;
    }

    if (item.quantity < product.min_order_qty) {
      const err = new Error(
        `Quantidade mínima para ${product.sku} (${product.name}) é ${product.min_order_qty} ${product.unit}(s).`
      );
      err.statusCode = 422;
      err.code = 'MIN_ORDER_QTY_NOT_MET';
      throw err;
    }

    const subtotalCents = Number(product.unit_price_cents) * item.quantity;
    totalCents += subtotalCents;

    resolvedItems.push({
      sku: product.sku,
      name: product.name,
      unit: product.unit,
      quantity: item.quantity,
      unit_price_cents: Number(product.unit_price_cents),
      subtotal_cents: subtotalCents
    });
  }

  return { items: resolvedItems, total_cents: totalCents };
}

async function simulateOrder(items) {
  return calculateOrderItems(items);
}

async function createOrder(payload) {
  const calculated = await calculateOrderItems(payload.items);
  const orderId = `ord_${uuidv4()}`;
  const createdAt = new Date().toISOString();
  const client = await db.getClient();

  try {
    await client.query('BEGIN');

    await client.query(
      `INSERT INTO orders (id, customer_name, customer_document, customer_email, total_cents, status, created_at)
       VALUES ($1, $2, $3, $4, $5, 'AWAITING_PAYMENT', $6)`,
      [
        orderId,
        payload.customer_name,
        payload.customer_document,
        payload.customer_email,
        calculated.total_cents,
        createdAt
      ]
    );

    for (const item of calculated.items) {
      await client.query(
        `INSERT INTO order_items (order_id, sku, quantity, unit_price_cents, subtotal_cents)
         VALUES ($1, $2, $3, $4, $5)`,
        [orderId, item.sku, item.quantity, item.unit_price_cents, item.subtotal_cents]
      );
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  return {
    id: orderId,
    customer_name: payload.customer_name,
    customer_document: payload.customer_document,
    customer_email: payload.customer_email,
    status: 'AWAITING_PAYMENT',
    total_cents: calculated.total_cents,
    items: calculated.items,
    created_at: createdAt
  };
}

async function getOrderById(orderId) {
  const { rows: orderRows } = await db.query('SELECT * FROM orders WHERE id = $1', [orderId]);
  const order = orderRows[0];
  if (!order) return null;

  const { rows: items } = await db.query(
    'SELECT sku, quantity, unit_price_cents, subtotal_cents FROM order_items WHERE order_id = $1 ORDER BY id ASC',
    [orderId]
  );

  return { ...order, total_cents: Number(order.total_cents), items };
}

module.exports = { simulateOrder, createOrder, getOrderById };