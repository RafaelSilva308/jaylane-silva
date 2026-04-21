require('dotenv').config();

const express = require('express');
const cors = require('cors');

const availabilityRouter = require('./routes/availability');
const bookingsRouter = require('./routes/bookings');
const baileys = require('./services/baileys');

const PORT = Number(process.env.PORT) || 3001;
const ORIGINS = (process.env.CLIENT_ORIGIN || 'http://localhost:5500,http://127.0.0.1:5500')
  .split(',')
  .map(s => s.trim())
  .filter(Boolean);

const app = express();

app.use(cors({
  origin(origin, cb) {
    if (!origin) return cb(null, true);
    if (ORIGINS.includes(origin)) return cb(null, true);
    if (ORIGINS.includes('*')) return cb(null, true);
    return cb(new Error(`Origin ${origin} não permitida.`));
  },
}));
app.use(express.json({ limit: '64kb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, whatsapp: baileys.getStatus() });
});

app.use('/api/availability', availabilityRouter);
app.use('/api/bookings', bookingsRouter);

app.use((err, _req, res, _next) => {
  console.error('[server] erro não tratado:', err);
  const status = err.status || 500;
  res.status(status).json({ error: err.message || 'Erro interno.' });
});

app.listen(PORT, () => {
  console.log(`[server] API ouvindo em http://localhost:${PORT}`);
  console.log(`[server] CORS permitido para: ${ORIGINS.join(', ')}`);
});

baileys.start().catch((err) => {
  console.error('[server] falha ao iniciar Baileys:', err);
});
