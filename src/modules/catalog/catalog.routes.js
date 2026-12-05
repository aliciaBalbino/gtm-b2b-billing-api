const { Router } = require('express');
const catalogRepo = require('./catalog.repository');

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const items = await catalogRepo.listActiveItems();
    res.status(200).json({ items });
  } catch (err) {
    next(err);
  }
});

module.exports = router;