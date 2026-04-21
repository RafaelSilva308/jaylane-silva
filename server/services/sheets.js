const path = require('path');
const fs = require('fs');
const { google } = require('googleapis');

let sheetsClient = null;

function resolveKeyPath() {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_KEY || './google-key.json';
  return path.isAbsolute(raw) ? raw : path.join(__dirname, '..', raw);
}

async function getClient() {
  if (sheetsClient) return sheetsClient;

  const keyPath = resolveKeyPath();
  if (!fs.existsSync(keyPath)) {
    throw new Error(`Chave da Service Account não encontrada em ${keyPath}. Veja server/README.md.`);
  }

  const auth = new google.auth.GoogleAuth({
    keyFile: keyPath,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });

  sheetsClient = google.sheets({ version: 'v4', auth });
  return sheetsClient;
}

function formatTimestampBR(iso) {
  const d = new Date(iso);
  return d.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
}

async function appendBooking(sheetId, booking) {
  if (!sheetId) {
    throw new Error('googleSheetId não configurado em server/config.json.');
  }
  const tab = process.env.GOOGLE_SHEET_TAB || 'Agendamentos';
  const sheets = await getClient();

  const row = [
    formatTimestampBR(booking.createdAt),
    booking.clientName,
    booking.clientPhone,
    booking.serviceDescription,
    booking.date,
    booking.time,
  ];

  await sheets.spreadsheets.values.append({
    spreadsheetId: sheetId,
    range: `${tab}!A:F`,
    valueInputOption: 'USER_ENTERED',
    insertDataOption: 'INSERT_ROWS',
    requestBody: { values: [row] },
  });
}

module.exports = { appendBooking };
