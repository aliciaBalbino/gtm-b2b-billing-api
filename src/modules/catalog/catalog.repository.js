const db = require('../../database/db');

async function listActiveItems() {
  const { rows } = await db.query(
    'SELECT sku, name, unit, unit_price_cents, min_order_qty FROM catalog_items WHERE active = TRUE ORDER BY sku ASC'
  );
  return rows;
}

async function findBySku(sku) {
  const { rows } = await db.query(
    'SELECT sku, name, unit, unit_price_cents, min_order_qty, active FROM catalog_items WHERE sku = $1',
    [sku]
  );
  return rows[0] || null;
}

module.exports = { listActiveItems, findBySku };