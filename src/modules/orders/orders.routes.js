const { Router } = require('express');
const { validateBody } = require('../../middlewares/validateRequest');
const { simulateOrderSchema, createOrderSchema } = require('./orders.schema');
const ordersService = require('./orders.service');

const router = Router();

router.post('/simulate', validateBody(simulateOrderSchema), async (req, res, next) => {
  try {
    const simulation = await ordersService.simulateOrder(req.body.items);
    res.status(200).json(simulation);
  } catch (err) {
    next(err);
  }
});

router.post('/', validateBody(createOrderSchema), async (req, res, next) => {
  try {
    const order = await ordersService.createOrder(req.body);
    res.status(201).json(order);
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const order = await ordersService.getOrderById(req.params.id);
    if (!order) {
      return res.status(404).json({ error: 'ORDER_NOT_FOUND', message: 'Pedido não encontrado.' });
    }
    return res.status(200).json(order);
  } catch (err) {
    next(err);
  }
});

module.exports = router;