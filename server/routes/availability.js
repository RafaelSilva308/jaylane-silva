const express = require('express');
const { availabilityForMonth } = require('../services/availability');

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const year = Number(req.query.year);
    const month = Number(req.query.month);

    if (!Number.isInteger(year) || year < 2024 || year > 2100) {
      return res.status(400).json({ error: 'Parâmetro "year" inválido.' });
    }
    if (!Number.isInteger(month) || month < 1 || month > 12) {
      return res.status(400).json({ error: 'Parâmetro "month" inválido (1–12).' });
    }

    const slotsByDate = await availabilityForMonth(year, month);
    res.json({ year, month, slotsByDate });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
