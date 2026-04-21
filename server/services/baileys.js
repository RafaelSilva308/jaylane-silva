const path = require('path');
const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
} = require('@whiskeysockets/baileys');
const qrcode = require('qrcode-terminal');
const pino = require('pino');

const AUTH_DIR = path.join(__dirname, '..', 'auth');

let sock = null;
let isReady = false;
let startPromise = null;

async function start() {
  if (startPromise) return startPromise;
  startPromise = (async () => {
    const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
    const { version } = await fetchLatestBaileysVersion();

    sock = makeWASocket({
      version,
      auth: state,
      logger: pino({ level: 'silent' }),
      browser: ['MarianaScheduler', 'Chrome', '1.0.0'],
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        console.log('\n[baileys] Escaneie o QR code abaixo com o WhatsApp da Mariana:');
        console.log('(WhatsApp > Configurações > Aparelhos conectados > Conectar um aparelho)\n');
        qrcode.generate(qr, { small: true });
      }

      if (connection === 'open') {
        isReady = true;
        console.log('[baileys] connection open — WhatsApp autenticado e pronto.');
      }

      if (connection === 'close') {
        isReady = false;
        const statusCode = lastDisconnect?.error?.output?.statusCode;
        const loggedOut = statusCode === DisconnectReason.loggedOut;
        console.warn(`[baileys] connection closed (status=${statusCode}, loggedOut=${loggedOut}).`);

        if (!loggedOut) {
          console.log('[baileys] reconectando em 3s...');
          startPromise = null;
          setTimeout(() => start().catch(err => console.error('[baileys] reconnect error', err)), 3000);
        } else {
          console.error('[baileys] sessão deslogada. Apague a pasta server/auth/ e reinicie para escanear novo QR.');
        }
      }
    });
  })();

  return startPromise;
}

async function sendMessage(numberE164, text) {
  if (!sock || !isReady) {
    throw new Error('WhatsApp ainda não está conectado. Escaneie o QR code e tente novamente.');
  }
  const jid = `${numberE164}@s.whatsapp.net`;
  await sock.sendMessage(jid, { text });
}

function getStatus() {
  return { ready: isReady };
}

module.exports = { start, sendMessage, getStatus };
