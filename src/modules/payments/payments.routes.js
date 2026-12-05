const { Router } = require('express');
const { validateBody } = require('../../middlewares/validateRequest');
const { createPaymentSchema } = require('./payments.schema');
const paymentsService = require('./payments.service');

const router = Router();

router.post('/', validateBody(createPaymentSchema), async (req, res, next) => {
  try {
    const payment = await paymentsService.createPayment(req.body);
    res.status(201).json(payment);
  } catch (err) {
    next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const payments = await paymentsService.listPayments({
      status: req.query.status,
      method: req.query.method,
      orderId: req.query.order_id
    });
    res.status(200).json({ items: payments });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const payment = await paymentsService.getPaymentById(req.params.id);
    if (!payment) {
      return res.status(404).json({ error: 'PAYMENT_NOT_FOUND', message: 'Cobrança não encontrada.' });
    }
    return res.status(200).json(payment);
  } catch (err) {
    next(err);
  }
});

module.exports = router;