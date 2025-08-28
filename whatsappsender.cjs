// whatsappsender.cjs

const { google } = require('googleapis');
const { Client, LocalAuth } = require('whatsapp-web.js');
require('dotenv').config();

// NEW: grab min/max delay from .env (fallback to 2–5s)
const MIN_DELAY = parseInt(process.env.MIN_DELAY_MS, 10) || 2000;
const MAX_DELAY = parseInt(process.env.MAX_DELAY_MS, 10) || 5000;

// returns a promise that resolves after `ms` milliseconds
function pause(ms) {
  return new Promise(r => setTimeout(r, ms));
}

// NEW: random integer between min (inclusive) and max (inclusive)
function getRandomDelay(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

async function getLeads() {
  const auth = new google.auth.JWT({
    email: process.env.GOOGLE_CLIENT_EMAIL,
    key: process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly']
  });
  await auth.authorize();

  const sheets = google.sheets({ version: 'v4', auth });
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: process.env.BATCH_SHEET_ID,
    range: 'Sheet1!A:B'
  });

  return (res.data.values || [])
    .slice(1)
    .map(([name, phone]) => ({ name: name.trim(), phone: phone.trim() }));
}

async function sendWhatsApp() {
  const sendResults = [];
  const template = (process.env.MESSAGE || '').replace(/\\n/g, '\n');

  const client = new Client({
    authStrategy: new LocalAuth({ clientId: 'automation' }),
    puppeteer: {
      executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      headless: false,
      args: ['--no-sandbox','--disable-setuid-sandbox']
    }
  });

  return new Promise((resolve, reject) => {

    client.on('qr', qr => {
      console.log('❗ Scan QR (one‐time)');
      require('qrcode-terminal').generate(qr, { small: true });
    });

    client.on('auth_failure', err => {
      console.error('❌ Auth failure:', err);
      reject(new Error('WhatsApp authentication failed'));
    });

    client.on('ready', async () => {
      try {
        console.log('✅ WhatsApp session ready');
        console.log('🔍 Loading leads…');
        const leads = await getLeads();
        console.log(`🔍 ${leads.length} lead(s) found`);
        if (!leads.length) return reject(new Error('No leads to message'));

        // 4) Send loop
        for (const { name, phone } of leads) {
          let raw = phone.replace(/\D/g, '');
          if (raw.startsWith('0')) raw = '44' + raw.slice(1);
          else if (!raw.startsWith('44')) raw = '44' + raw;
          const chatId = `${raw}@c.us`;

          const text = template
            .replace('{name}', name)
            .replace('{type}', 'cafe');

          console.log(`✉️  Sending to ${chatId}`);
          try {
            const sent = await client.sendMessage(chatId, text);
            console.log(`   ✅ Sent: ${sent.id._serialized}`);
            sendResults.push({ chatId, status: 'sent', id: sent.id._serialized });
          } catch (err) {
            console.error(`   ❌ Error to ${chatId}:`, err.message);
            sendResults.push({ chatId, status: 'error', error: err.message });
          }

          // UPDATED: introduce a random pause between sends
          const delay = getRandomDelay(MIN_DELAY, MAX_DELAY);
          console.log(`⏱  Waiting ${delay}ms before next send…`);
          await pause(delay);
        }

        // 5) Tear down and resolve
        await client.destroy();
        console.log('🎉 All messages processed');
        resolve(sendResults);

      } catch (err) {
        reject(err);
      }
    });

    // 6) Launch WhatsApp
    client.initialize();
  });
}

module.exports = sendWhatsApp;

// If run directly, you’ll still get useful logs:
if (require.main === module) {
  sendWhatsApp()
    .then(results => console.log('✅ Done:', results))
    .catch(err => console.error('❌ Failed:', err));
}





