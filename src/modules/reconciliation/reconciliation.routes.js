const { Router } = require('express');
const { validateBody } = require('../../middlewares/validateRequest');
const { webhookEventSchema } = require('./reconciliation.schema');
const reconciliationService = require('./reconciliation.service');

const router = Router();

router.post('/juntosefaz', validateBody(webhookEventSchema), async (req, res, next) => {
  try {
    const result = await reconciliationService.processWebhookEvent(req.body);
    const statusCode = result.idempotent_replay ? 200 : 202;
    res.status(statusCode).json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/events', async (req, res, next) => {
  try {
    const items = await reconciliationService.listWebhookEvents();
    res.status(200).json({ items });
  } catch (err) {
    next(err);
  }
});

module.exports = router;