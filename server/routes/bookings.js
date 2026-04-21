const express = require('express');
const { v4: uuidv4 } = require('uuid');
const {
  loadConfig,
  isSlotAvailable,
  addBooking,
} = require('../services/availability');
const baileys = require('../services/baileys');
const sheets = require('../services/sheets');

const router = express.Router();

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;

function validatePayload(body) {
  const errors = [];
  const clientName = (body.clientName || '').trim();
  const clientPhone = (body.clientPhone || '').trim();
  const serviceDescription = (body.serviceDescription || '').trim();
  const date = (body.date || '').trim();
  const time = (body.time || '').trim();

  if (clientName.length < 2 || clientName.length > 120) errors.push('Nome inválido.');
  if (!/^\+?\d[\d\s\-()]{7,20}$/.test(clientPhone)) errors.push('Telefone inválido.');
  if (serviceDescription.length < 3 || serviceDescription.length > 500) errors.push('Descrição do serviço inválida.');
  if (!DATE_RE.test(date)) errors.push('Data inválida (formato YYYY-MM-DD).');
  if (!TIME_RE.test(time)) errors.push('Horário inválido (formato HH:mm).');

  return {
    errors,
    data: { clientName, clientPhone, serviceDescription, date, time },
  };
}

function buildWhatsappMessage(booking) {
  return [
    '📅 *Novo agendamento!*',
    '',
    `👤 Cliente: ${booking.clientName}`,
    `📱 Telefone: ${booking.clientPhone}`,
    `💅 Serviço: ${booking.serviceDescription}`,
    `🗓️ Data: ${formatDateBR(booking.date)}`,
    `⏰ Horário: ${booking.time}`,
  ].join('\n');
}

function formatDateBR(yyyyMmDd) {
  const [y, m, d] = yyyyMmDd.split('-');
  return `${d}/${m}/${y}`;
}

router.post('/', async (req, res, next) => {
  try {
    const { errors, data } = validatePayload(req.body || {});
    if (errors.length) {
      return res.status(400).json({ error: errors.join(' ') });
    }

    const available = await isSlotAvailable(data.date, data.time);
    if (!available) {
      return res.status(409).json({ error: 'Esse horário não está mais disponível.' });
    }

    const booking = {
      id: uuidv4(),
      ...data,
      createdAt: new Date().toISOString(),
    };

    await addBooking(booking);

    const config = await loadConfig();
    const notifyResults = await Promise.allSettled([
      baileys.sendMessage(config.marianaWhatsappE164, buildWhatsappMessage(booking)),
      sheets.appendBooking(config.googleSheetId, booking),
    ]);

    const warnings = [];
    notifyResults.forEach((r, i) => {
      if (r.status === 'rejected') {
        const label = i === 0 ? 'whatsapp' : 'sheets';
        console.error(`[bookings] ${label} falhou:`, r.reason?.message || r.reason);
        warnings.push(label);
      }
    });

    res.status(201).json({
      ok: true,
      booking: {
        id: booking.id,
        date: booking.date,
        time: booking.time,
      },
      warnings,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
